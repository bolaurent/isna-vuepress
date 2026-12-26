// Builds the full-text search index into _book/pagefind. Runs after `vuepress build`.
const fs = require('fs')
const path = require('path')

const OUT = path.join(__dirname, '..', '_book')

// Pages left out: the search page itself, and pages that repeat another page.
const SKIP = [/^search\//, /^404\.html$/, /^faq\/printable\//, /^taxonomy\//]

function htmlFiles (dir, found = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) htmlFiles(p, found)
    else if (e.name.endsWith('.html')) found.push(p)
  }
  return found
}

const check = r => { if (r.errors && r.errors.length) throw new Error(r.errors.join('; ')); return r }

async function main () {
  const pagefind = await import('pagefind')
  const { index } = check(await pagefind.createIndex({
    rootSelector: '.theme-default-content',
    excludeSelectors: ['.header-anchor', '.table-of-contents'],
    forceLanguage: 'en'
  }))

  let pages = 0
  for (const file of htmlFiles(OUT)) {
    const rel = path.relative(OUT, file).split(path.sep).join('/')
    if (SKIP.some(re => re.test(rel))) continue
    const html = fs.readFileSync(file, 'utf8')
      .replace(/(<div class="theme-default-content[^"]*")/, '$1 data-pagefind-filter="type:page"')
    check(await index.addHTMLFile({ sourcePath: rel, content: html }))
    pages++
  }

  // One record per PDF page, so that a result opens at the right page.
  let pdfPages = 0
  for (const doc of JSON.parse(fs.readFileSync(path.join(__dirname, 'pdf-text.json'), 'utf8'))) {
    if (!fs.existsSync(path.join(OUT, doc.file))) throw new Error('Missing PDF: ' + doc.file)
    for (let i = 0; i < doc.pages.length; i++) {
      if (!doc.pages[i]) continue
      check(await index.addCustomRecord({
        url: encodeURI(doc.file).replace(/'/g, '%27') + '#page=' + (i + 1),
        content: doc.pages[i],
        language: 'en',
        meta: { title: doc.title, page: String(i + 1) },
        filters: { type: ['pdf'] }
      }))
      pdfPages++
    }
  }

  check(await index.writeFiles({ outputPath: path.join(OUT, 'pagefind') }))
  await pagefind.close()
  console.log(`Search index: ${pages} web pages, ${pdfPages} PDF pages`)
}

main().catch(e => { console.error(e); process.exit(1) })
