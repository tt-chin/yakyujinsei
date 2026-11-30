// Review-only projection. Keep the saved tournament line and live award cards intact.
export function formatAmateurResultLine(line){
  return typeof line==='string'?line.replace(/[（(]能力点(?:\+\d+|なし)[）)]/g,''):'';
}
