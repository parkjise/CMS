const fs = require('node:fs')
const path = require('node:path')
const names = new Set()
for (const site of require('./sites.json')) {
  for (const { imageUrl } of [site, ...site.items])
    if (imageUrl?.startsWith('sample:')) names.add(imageUrl)
}
const dirs = ['dyna/1.0.0/corp', 'luma/1.0.0'].map((d) =>
  path.resolve('apps/client/public/templates', d)
)
module.exports = Object.fromEntries(
  [...names].map((key) => {
    const file = dirs.map((d) => path.join(d, key.slice(7) + '.webp')).find((f) => fs.existsSync(f))
    if (!file) throw new Error(key)
    return [key, 'data:image/webp;base64,' + fs.readFileSync(file, 'base64')]
  })
)
Object.assign(module.exports, require('./illustrations.cjs'))
