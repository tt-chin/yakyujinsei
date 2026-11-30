// Browser.close also awaits temporary-profile removal. Only a disconnected
// browser may downgrade that cleanup timeout; connected hangs/errors stay fatal.
export async function closeTestBrowser(browser,{timeoutMs=15000,warn=console.warn}={}){
  let timer;
  try{await Promise.race([browser.close(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('BROWSER_CLOSE_TIMEOUT')),timeoutMs);})]);return null;}
  catch(error){
    if(error.message!=='BROWSER_CLOSE_TIMEOUT'||browser.isConnected())throw error;
    const warning='BROWSER_CLEANUP_WARNING: browser disconnected; temporary-profile cleanup timed out';warn(warning);return warning;
  }finally{clearTimeout(timer);}
}
