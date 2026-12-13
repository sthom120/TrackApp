# Release 1 dependency review

The checkpoint at 7169302 reported 12 affected packages in npm audit. All were development dependencies. The production-only audit reported zero. Paths below start at the project root. Each row gives a representative path.

| Dependency path | Severity | Exposure |
| --- | --- | --- |
| eslint | Moderate | Affected glob matching |
| eslint → @eslint/config-array | Moderate | Affected glob matching |
| eslint → minimatch | Moderate | Expensive or incorrect matching |
| eslint → minimatch → brace-expansion | High | Resource exhaustion on complex patterns |
| eslint → cross-spawn | Critical | Windows command or argument injection when spawning processes with untrusted input |
| eslint-plugin-react-hooks → @babel/core → @babel/helper-compilation-targets → browserslist | High | Memory exhaustion or unsafe handling of custom statistics |
| Same browserslist path → baseline-browser-mapping | Moderate | Invalid input can terminate tooling |
| eslint-plugin-react-hooks → zod | High | Excessive memory use validating large collections |
| vite | High | Development server file exposure, script execution and editor launch risks |
| vite → postcss | High | Unintended local source map reads |
| vite → postcss → nanoid | High | Invalid generator sizes can cause hangs |
| vite → postcss → source-map-js | High | Malformed source maps can stall processing |

These findings primarily affect machines running the toolchain on untrusted inputs or exposing a development server. They do not indicate that stored health records were accessed. Use a production build for deployment and keep development servers private.

A compatible npm audit fix updated the lockfile without changing manifest ranges. Both full and production-only audits returned zero findings. Lint and the production build passed.
