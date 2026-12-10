import { readFile, readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'

const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const dependencies = {
  ...packageJson.dependencies,
  ...packageJson.devDependencies,
}
const firebasePackages = Object.keys(dependencies).filter((name) =>
  name === 'firebase' || name.startsWith('firebase-') || name.startsWith('@firebase/'),
)

async function collectSourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...await collectSourceFiles(path))
    else if (['.ts', '.tsx', '.js', '.jsx'].includes(extname(entry.name))) files.push(path)
  }
  return files
}

const sourceFiles = await collectSourceFiles(new URL('../src', import.meta.url).pathname)
const firebaseImports = []
for (const file of sourceFiles) {
  const source = await readFile(file, 'utf8')
  if (/from\s*['"](?:firebase(?:\/[^'"]*)?|@firebase\/[^'"]+)['"]|import\s*\(['"](?:firebase|@firebase\/)/.test(source)) {
    firebaseImports.push(file)
  }
}

if (firebasePackages.length || firebaseImports.length) {
  console.error('Firebase prohibition check failed.')
  if (firebasePackages.length) console.error('Packages:', firebasePackages.join(', '))
  if (firebaseImports.length) console.error('Imports:', firebaseImports.join(', '))
  process.exit(1)
}

console.log('Firebase prohibition check passed: no Firebase packages or source imports.')
