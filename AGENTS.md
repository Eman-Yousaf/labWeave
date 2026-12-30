# Engineering conventions

- Keep coordination in the browser. Obtain scoped consent before peer requests.
- Treat agent output as advisory. Confirm requirements and validate structured offers against the approved origin. Render catalog fields as text.
- Use integer USD cents, canonical UTC timestamps and bounded inputs. Keep the verifier independent of the search algorithm.
- Run `npm test`, `npm run benchmark` and `npm run build`. Exercise Chrome and the pinned upstream checker before releasing changes to the sites. See [validation](docs/validation.md).
- Keep credentials, local logs and browser profiles out of Git. Distinguish scripted inference from live model evidence in test reports.
