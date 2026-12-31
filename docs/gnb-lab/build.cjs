// Run with node docs/gnb-lab/build.cjs from the workspace root.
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
const folders = [
  __dirname + '/reference/',
  path.resolve(__dirname, '../login-lab/reference') + '/',
  path.resolve(__dirname, '../greeting-lab/reference') + '/',
  path.resolve(__dirname, '../notice-lab/reference') + '/',
  path.resolve(__dirname, '../hero-lab/reference') + '/',
  path.resolve(__dirname, '../sections-lab/reference') + '/',
  path.resolve(__dirname, '../sub-hero-lab/reference') + '/',
]
const shots = Object.fromEntries(
  folders.flatMap((folder) =>
    fs.existsSync(folder)
      ? fs
          .readdirSync(folder)
          .filter((name) => name.endsWith('.jpg'))
          .map((name) => [name, 'data:image/jpeg;base64,' + fs.readFileSync(folder + name, 'base64')])
      : []
  )
)
Object.assign(shots, require('../sections-lab/sampleImages.cjs'))
const html =
  '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>테넌트 GNB 비교실</title><style>' +
  get('.css') +
  '</style><div id="root"></div><script>window.shots=' +
  JSON.stringify(shots) +
  ';' +
  get('.js').replace(/<\/script/gi, '<\\/script') +
  '</script></html>'
fs.writeFileSync(__dirname + '/index.html', html)
