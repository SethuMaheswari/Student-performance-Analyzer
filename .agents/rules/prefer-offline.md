---
trigger: always_on
---

# Offline Preference

- `prefer-offline = true`: Always prefer offline, local resources first.
- Do not run web searches, fetch remote documentation, or browse external URLs unless local files/docs cannot answer the question or I explicitly instruct you to go online.
- When running package managers or CLI tools (such as `npm`, `pnpm`, or `pip`), prefer offline/cache-first flags (for example, `--prefer-offline` or `--offline`) whenever supported.
