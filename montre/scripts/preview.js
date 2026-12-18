// Lance `zeus preview` en affichant aussi le lien contenu dans le QR code,
// pour pouvoir en refaire un QR code propre en image si le Terminal le rend illisible.
const { execSync, spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const os = require('os')

const racine = execSync('npm root -g').toString().trim()
const qr = path.join(racine, '@zeppos/zeus-cli/node_modules/qrcode-terminal')
const hook = path.join(os.tmpdir(), 'zeus-qr-hook.js')
fs.writeFileSync(
  hook,
  `const q = require(${JSON.stringify(qr)});
const g = q.generate;
q.generate = (u, o, c) => {
  console.log('\\nLIEN QR : ' + u + '\\n');
  return g.call(q, u, o, c);
};
`
)

const env = Object.assign({}, process.env, {
  NODE_OPTIONS: ((process.env.NODE_OPTIONS || '') + ' --require ' + hook).trim()
})
spawn('zeus', ['preview'].concat(process.argv.slice(2)), { stdio: 'inherit', env }).on('exit', (c) => process.exit(c || 0))
