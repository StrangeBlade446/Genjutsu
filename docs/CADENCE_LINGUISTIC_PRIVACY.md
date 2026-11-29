# Cadence 2.0 Linguistic Stylometry Privacy

## Scope & Consent
Implemented in `backend/cadence/stylometry.py` and `backend/cadence/model.py`:
- **Disabled by Default**: `stylometry_enabled` defaults to `false`.
- **Exercise-Scoped Only**: Linguistic analysis only inspects text typed inside explicitly approved Cadence typing exercises or challenge prompts—never background OS windows, chats, or browsers.
- **Zero Raw Text Retention**: `extract_stylometry_features(text)` computes numerical ratios in memory and discards the raw text immediately. Only numerical feature distributions are stored in the DPAPI-encrypted profile.

## Extracted Numerical Signals
- **English Spelling & Phrasing Pairs**: e.g. `colour`/`color`, `favour`/`favor`, `grey`/`gray`, `please`/`pls`, `thanks`/`thx`, `you`/`u`, `because`/`bcoz`.
- **Hinglish & Code-Switching Pairs**: e.g. `haan`/`han`, `nahi`/`nhi`, `kya`/`kia`, `acha`/`achha`, `thik`/`theek`, `karna`/`krna`, `bhai`/`bro`, `yaar`/`yar`, `arre`/`arey`.
- **Expressive Habits**: `emoji_rate`, `laughter_rate` (`haha`/`lmao`/`lol`), `punctuation_burst_rate` (`!!`/`??`/`...`), `contraction_rate`.

## Independent Deletion
Users can toggle consent or delete only their linguistic profile via `POST /api/cadence/stylometry/consent` or `DELETE /api/cadence/stylometry` without deleting their keystroke timing baseline.
