/* eslint-disable @typescript-eslint/no-require-imports */

const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");

const originalResolveFilename = Module._resolveFilename;

if (!require.extensions[".ts"]?.__positionKpisRegistered) {
    const loadTypeScript = function loadTypeScript(module, filename) {
        const source = fs.readFileSync(filename, "utf8");
        const output = ts.transpileModule(source, {
            compilerOptions: {
                esModuleInterop: true,
                module: ts.ModuleKind.CommonJS,
                target: ts.ScriptTarget.ES2022,
            },
        }).outputText;

        module._compile(output, filename);
    };
    loadTypeScript.__positionKpisRegistered = true;
    require.extensions[".ts"] = loadTypeScript;
}

if (!Module._resolveFilename.__positionKpisRegistered) {
    const resolveTypeScript = function resolveTypeScript(request, parent, isMain, options) {
        try {
            return originalResolveFilename.call(this, request, parent, isMain, options);
        } catch (error) {
            const isRelativeImport = request.startsWith(".") || request.startsWith("/");
            const hasExtension = path.extname(request) !== "";

            if (!isRelativeImport || hasExtension) {
                throw error;
            }

            return originalResolveFilename.call(this, `${request}.ts`, parent, isMain, options);
        }
    };
    resolveTypeScript.__positionKpisRegistered = true;
    Module._resolveFilename = resolveTypeScript;
}
