// Use the same browser for standalone tests and recorded takes.
const {existsSync}=require('node:fs')
const {chromium}=require('playwright-core')
const executablePath=process.env.CHROMIUM_PATH||[
 chromium.executablePath(),
 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(existsSync)
module.exports={chromium,executablePath}
