"""Comprehensive Phase 13 hardening, calibration, anti-spoofing & ablation tests for Cadence 2.0."""

from __future__ import annotations

import random
from pathlib import Path

import pytest

from backend.cadence.challenges import generate_random_paragraphs, verify_challenge_accuracy
from backend.cadence.ensemble import (
    MultiModelVerifier,
    calibrate_thresholds_from_partitions,
    learn_personalized_weights,
)
from backend.cadence.experiments import _gen_user_session, run_ablation_and_security_suite
from backend.cadence.features import detect_synthetic_input_anomaly, extract_cadence_features
from backend.cadence.lock import CadenceLockService
from backend.cadence.model import CadenceEngine
from backend.core.event_bus import EventBus
from backend.vault.store import VaultStore


def test_feature_quality_control_filters_repeats_and_missing_keyups() -> None:
    events = [
        {"key_class": "alpha", "dwell_ms": 85.0, "flight_ms": None, "down_ts": 1000.0},
        {"key_class": "alpha", "dwell_ms": 85.0, "flight_ms": 15.0, "down_ts": 1020.0, "is_repeat": True},
        {"key_class": "alpha", "dwell_ms": 0.0, "flight_ms": 110.0, "down_ts": 1195.0, "missing_keyup": True},
        {"key_class": "caps_lock", "dwell_ms": 92.0, "flight_ms": 120.0, "down_ts": 1350.0, "altgr": True, "layout": "en-US"},
    ]
    for i in range(18):
        events.append(
            {
                "key_class": "alpha",
                "dwell_ms": 88.0 + (i % 5) * 3.0,
                "flight_ms": 115.0 + (i % 4) * 4.0,
                "down_ts": 1500.0 + i * 210.0,
            }
        )
    res = extract_cadence_features(events, [])
    assert res["quality"]["repeat_filtered_count"] == 1
    assert res["quality"]["missing_event_rate"] > 0.0
    assert res["quality"]["layout_flags"]["altgr_detected"] is True
    assert res["quality"]["layout_flags"]["layouts"] == ["en-US"]
    assert res["quality"]["device_support"]["keypress_force"] is False
    assert res["vector"]["digraph_latency_median_ms"] > 0.0
    assert res["vector"]["trigraph_latency_median_ms"] > 0.0


def test_personalized_weighting_damps_rare_and_collinear_features() -> None:
    rng = random.Random(42)
    sessions = [_gen_user_session(rng, count=35) for _ in range(6)]
    vecs = [extract_cadence_features(k, m)["vector"] for k, m in sessions]
    cnts = [extract_cadence_features(k, m)["counts"] for k, m in sessions]
    learned = learn_personalized_weights(vecs, cnts)
    assert learned["weight_source"] == "personalized_learned"
    # Rare/absent caps_lock should not exceed high-observation core timing weights
    assert learned["learned_weights"]["caps_lock_ratio"] < learned["learned_weights"]["dwell_median_ms"]


def test_multi_model_verifier_separates_insufficient_from_inconsistent() -> None:
    rng = random.Random(99)
    genuine_train = [_gen_user_session(rng, count=35, dwell_mean=90.0, flight_mean=125.0) for _ in range(6)]
    train_vecs = [extract_cadence_features(k, m)["vector"] for k, m in genuine_train]
    verifier = MultiModelVerifier(train_vecs)
    medians = train_vecs[0]
    scales = {k: 18.0 for k in medians}
    weights = {k: 1.0 for k in medians}

    # Too few events -> INCONCLUSIVE (never INCONSISTENT)
    short_ext = extract_cadence_features(genuine_train[0][0][:5], [])
    short_res = verifier.score_probe(
        probe_vec=short_ext["vector"],
        probe_counts=short_ext["counts"],
        probe_quality=short_ext["quality"],
        baseline_medians=medians,
        baseline_scales=scales,
        weights_map=weights,
        available_groups={"temporal_dynamics", "correction_behavior"},
        stylometry_enabled=False,
    )
    assert short_res["outcome"] == "INCONCLUSIVE"
    assert "robust_mad" in short_res["model_scores"]
    assert "one_class_svm" in short_res["model_scores"]
    assert "isolation_forest" in short_res["model_scores"]


def test_threshold_calibration_reports_ci_and_uncertainty() -> None:
    cal = calibrate_thresholds_from_partitions(
        genuine_scores=[0.88, 0.85, 0.82, 0.79, 0.91, 0.84],
        impostor_scores=[0.41, 0.38, 0.52, 0.45, 0.49, 0.36],
        target_far=0.05,
    )
    assert cal["valid"] is True
    assert cal["far"] == 0.0
    assert cal["frr"] == 0.0
    assert len(cal["far_ci_95"]) == 2
    assert cal["uncertainty_note"] is not None


def test_lock_session_binding_replay_and_drift_poisoning_guard(tmp_path: Path) -> None:
    vault = VaultStore(tmp_path / "vault")
    try:
        engine = CadenceEngine(vault)
        bus = EventBus()
        lock = CadenceLockService(vault=vault, engine=engine, bus=bus)
        sid = "S-1-5-21-TEST"
        rng = random.Random(7)
        samples = [{"key_events": k, "mouse_events": m} for k, m in (_gen_user_session(rng) for _ in range(4))]
        engine.enroll_from_samples(user_sid=sid, consented=True, samples=samples)

        # Cross-SID challenge binding mismatch
        ch_owner = lock.issue_challenge(sid, assurance_level=1)
        ch_other, err = lock.challenges.consume_challenge(ch_owner["challenge_id"], user_sid="S-1-5-21-OTHER")
        assert ch_other is None and "binding mismatch" in (err or "").lower()

        # Recorded timing replay across two different challenges
        ch1 = lock.issue_challenge(sid, assurance_level=1)
        ch2 = lock.issue_challenge(sid, assurance_level=1)
        rep_k, rep_m = _gen_user_session(rng)
        res1 = lock.attempt_unlock(
            user_sid=sid,
            challenge_id=ch1["challenge_id"],
            typed_text=ch1["paragraph"],
            key_events=rep_k,
            mouse_events=rep_m,
        )
        assert res1["authenticated"] is True
        assert res1["outcome"] == "CONSISTENT"

        res2 = lock.attempt_unlock(
            user_sid=sid,
            challenge_id=ch2["challenge_id"],
            typed_text=ch2["paragraph"],
            key_events=rep_k,
            mouse_events=rep_m,
        )
        assert res2["authenticated"] is False
        assert res2["outcome"] == "FAILED_INTEGRITY"
        assert res2["status"] == "timing_replay_detected"

        # Drift / poisoning guard refuses impostor update & advances maturity to drift_suspected
        imp_k, imp_m = _gen_user_session(rng, dwell_mean=180.0, flight_mean=280.0, left_shift_prob=0.05)
        with pytest.raises(ValueError, match="drift"):
            engine.update_profile_from_authorized_session(
                user_sid=sid,
                authorized=True,
                key_events=imp_k,
                mouse_events=imp_m,
            )
        assert engine.get_profile_status(sid)["model_maturity"] == "drift_suspected"
        assert len(lock.get_audit_log(sid)) >= 2
    finally:
        vault.close()


def test_ablation_and_adversarial_experiment_suite() -> None:
    report = run_ablation_and_security_suite(seed=2026)
    assert len(report["ablation"]) == 5
    full_cfg = next(c for c in report["ablation"] if c["configuration"] == "full_eligible_system")
    assert full_cfg["valid"] is True
    assert full_cfg["roc_auc"] >= 0.90
    adv = report["adversarial_checks"]
    assert adv["recorded_replay_rejected"] is True
    assert adv["synthetic_input_flagged"] is True
    assert adv["profile_poisoning_blocked"] is True


def test_relaxed_typo_accuracy_and_random_paragraphs_and_resource_lock_toggle(tmp_path: Path) -> None:
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from types import SimpleNamespace
    from backend.api.cadence_routes import build_cadence_router

    # 1. Typos forgiven if whole paragraph is typed; short stub rejected
    expected = "The quick signal checks Shift-case rhythm and steady keystroke flow."
    typo_typed = "Teh quikc signl cheks Shift-case rythm and stedy kystroke flw."
    ok, _, _ = verify_challenge_accuracy(expected, typo_typed)
    assert ok is True
    short_ok, _, _ = verify_challenge_accuracy(expected, "The quick")
    assert short_ok is False

    # 2. Random paragraph generation
    paras = generate_random_paragraphs(count=3, focus_groups=["alternative_keys"])
    assert len(paras) == 3

    # 3. Resource lock requires random-paragraph challenge when locked=True, or direct open when toggled off
    vault = VaultStore(tmp_path / "vault")
    try:
        bus = EventBus()
        hub = SimpleNamespace(
            vault=vault,
            bus=bus,
            identity=SimpleNamespace(user_sid="S-1-5-21-RES", account_name="tester"),
            orchestrator=SimpleNamespace(set_module_state=lambda *a, **kw: None),
        )
        app = FastAPI()
        app.include_router(build_cadence_router(hub))
        client = TestClient(app)

        rng = random.Random(101)
        samples = [{"key_events": k, "mouse_events": m} for k, m in (_gen_user_session(rng) for _ in range(3))]
        assert client.post("/api/cadence/enroll", json={"consented": True, "samples": samples}).status_code == 200
        assert client.post("/api/cadence/lock/recovery/setup").status_code == 200

        p_res = client.get("/api/cadence/paragraphs?count=1&purpose=strengthen")
        assert p_res.status_code == 200
        assert len(p_res.json()["paragraphs"]) == 1

        src_dir = tmp_path / "secret_src"
        src_dir.mkdir()
        (src_dir / "doc.txt").write_text("locked data", encoding="utf-8")
        prot = client.post("/api/cadence/folders/protect", json={"source_dir": str(src_dir), "label": "Docs"})
        assert prot.status_code == 200
        fid = prot.json()["folder_id"]

        dest_dir = tmp_path / "secret_dest"
        # Locked=True + enrolled -> 401 without paragraph challenge
        assert client.post(f"/api/cadence/folders/{fid}/unlock", json={"destination_dir": str(dest_dir)}).status_code == 401

        # With random paragraph challenge (with typos!) -> 200
        ch = client.post("/api/cadence/lock/challenge", json={"assurance_level": 2}).json()
        gk, gm = _gen_user_session(rng)
        typo_para = ch["paragraph"][:-4] + "xyzt"
        unlk = client.post(
            f"/api/cadence/folders/{fid}/unlock",
            json={
                "destination_dir": str(dest_dir),
                "challenge_id": ch["challenge_id"],
                "typed_text": typo_para,
                "key_events": gk,
                "mouse_events": gm,
            },
        )
        assert unlk.status_code == 200
        assert (dest_dir / "doc.txt").read_text(encoding="utf-8") == "locked data"

        # Toggle lock ON then OFF directly from Genjutsu
        assert client.post(f"/api/cadence/folders/{fid}/toggle-lock", json={"locked": True}).json()["locked"] is True
        assert client.post(f"/api/cadence/folders/{fid}/toggle-lock", json={"locked": False}).json()["locked"] is False
        dest_dir2 = tmp_path / "secret_dest2"
        assert client.post(f"/api/cadence/folders/{fid}/unlock", json={"destination_dir": str(dest_dir2)}).status_code == 200

        # True Lock removes plaintext folder (including nested empty subfolders) and restores on unlock
        true_src = tmp_path / "true_lock_src"
        true_src.mkdir()
        (true_src / "New folder").mkdir()
        (true_src / "New folder" / "Deep").mkdir()
        (true_src / "vaulted.txt").write_text("true lock secret", encoding="utf-8")
        tl_res = client.post(
            "/api/cadence/folders/protect",
            json={"source_dir": str(true_src), "label": "TrueLock", "remove_originals": True},
        )
        assert tl_res.status_code == 200
        assert tl_res.json()["originals_removed"] is True
        assert tl_res.json()["dir_count"] == 2
        assert not true_src.exists()
        tl_id = tl_res.json()["folder_id"]
        assert client.post(f"/api/cadence/folders/{tl_id}/toggle-lock", json={"locked": False}).status_code == 200
        assert client.post(f"/api/cadence/folders/{tl_id}/unlock", json={}).status_code == 200
        assert (true_src / "vaulted.txt").read_text(encoding="utf-8") == "true lock secret"
        assert (true_src / "New folder" / "Deep").is_dir()

        # Re-lock with True Lock and verify DELETE (Restore & Remove) restores plaintext before deleting vault
        assert client.post(f"/api/cadence/folders/{tl_id}/toggle-lock", json={"locked": True}).status_code == 200
        assert not true_src.exists()
        assert client.delete(f"/api/cadence/folders/{tl_id}").status_code == 200
        assert (true_src / "vaulted.txt").read_text(encoding="utf-8") == "true lock secret"

        # Calling protect twice on the exact same folder deduplicates instead of creating 2 entries
        dup1 = client.post("/api/cadence/folders/protect", json={"source_dir": f'"{true_src}"', "remove_originals": False}).json()
        dup2 = client.post("/api/cadence/folders/protect", json={"source_dir": str(true_src), "remove_originals": True}).json()
        assert dup1["folder_id"] == dup2["folder_id"]
        assert dup2["originals_removed"] is True
        assert not true_src.exists()
        assert client.delete(f"/api/cadence/folders/{dup2['folder_id']}").status_code == 200
        assert true_src.exists()

        # Windows app discovery & lock toggle
        disc = client.get("/api/cadence/apps/discover")
        assert disc.status_code == 200
        assert isinstance(disc.json()["apps"], list)
        app_reg = client.post(
            "/api/cadence/apps",
            json={"name": "Notepad", "exe_path": r"C:\Windows\System32\notepad.exe"},
        )
        assert app_reg.status_code == 200
        aid = app_reg.json()["app_id"]
        assert app_reg.json()["locked"] is True
        assert client.post(f"/api/cadence/apps/{aid}/toggle-lock", json={"locked": False}).json()["locked"] is False
    finally:
        vault.close()
