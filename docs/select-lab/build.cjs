// Run with node docs/select-lab/build.cjs from the workspace root.
const fs = require('node:fs'),
  path = require('node:path')
const base = path.resolve('apps/client/node_modules')
const esbuild = require(
  require.resolve('esbuild', {
    paths: [
      path.dirname(
        require.resolve('vite', {
          paths: [path.dirname(require.resolve('vitest', { paths: [base] }))],
        })
      ),
    ],
  })
)
const files = esbuild.buildSync({
  entryPoints: [__dirname + '/demo.tsx'],
  outdir: 'dist',
  bundle: true,
  loader: { '.jpg': 'dataurl' },
  nodePaths: [base],
  jsx: 'automatic',
  alias: { '@': path.resolve('apps/client') },
  define: {
    'process.env.NEXT_PUBLIC_CDN_HOSTNAME': 'undefined',
    'process.env.NODE_ENV': '"production"',
  },
  minify: true,
  write: false,
}).outputFiles
const get = (ext) => files.find((f) => f.path.endsWith(ext)).text
const html =
  '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>테넌트 셀렉트 컴포넌트 비교실</title><style>' +
  get('.css') +
  '</style><div id="root"></div><script>' +
  get('.js').replace(/<\/script/gi, '<\\/script') +
  '</script></html>'
fs.writeFileSync(__dirname + '/index.html', html)
