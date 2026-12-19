Running "bun run build"
$ next build && cp -r .next/static .next/standalone/.next/ && cp -r public .next/standalone/
▲ Next.js 16.1.3 (Turbopack)
- Experiments (use with caution):
  · serverActions
  Creating an optimized production build ...
(node:110) [DEP0205] DeprecationWarning: `module.register()` is deprecated. Use `module.registerHooks()` instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
> Build error occurred
Error: Turbopack build failed with 1 errors:
./src/components/library/task-editor.tsx:1029:1
Parsing ecmascript source code failed
  1027 |                       onClick={() => setPhases((prev) => toggleInList(prev, gp.id))}
  1028 |                       className={`rounded-full border px-3 py-1.5
> 1029 | 
       | ^
Expected '</', got '<eof>'
Import traces:
  Client Component Browser:
    ./src/components/library/task-editor.tsx [Client Component Browser]
    ./src/components/library/library-view.tsx [Client Component Browser]
    ./src/components/library/library-view.tsx [Server Component]
    ./src/app/dashboard/catedra/page.tsx [Server Component]
  Client Component SSR:
    ./src/components/library/task-editor.tsx [Client Component SSR]
    ./src/components/library/library-view.tsx [Client Component SSR]
    ./src/components/library/library-view.tsx [Server Component]
    ./src/app/dashboard/catedra/page.tsx [Server Component]
    at <unknown> (./src/components/library/task-editor.tsx:1029:1)
error: script "build" exited with code 1
Error: [BUILD_UTILS_SPAWN_1] Command "bun run build" exited with 1
