## 2024-05-28 - [Information Disclosure]
**Vulnerability:** Full error objects and partial API keys from `@google/genai` were being logged to the browser console.
**Learning:** External API clients often attach the original request, config, or sensitive headers to the Error object they throw on failure. Passing the entire error to `console.error` in a browser environment can leak API keys to end users.
**Prevention:** Never log raw Error objects from external services. Extract and log only the `error.message` or a generic failure string. Avoid logging API key representations entirely.
