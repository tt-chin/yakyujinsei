// UI-LAYOUT-COMBO-01 batch 2 (tasks/LAYOUT_COMBO_BATCH2_PLAN.md D4/D5): a gold result card gets a ★ tag at the start of
// its heading, read as 「重要イベント」 by screen readers. Added at display time and idempotent, so it also appears on
// trait cards rebuilt by archiveTraitResults and on completed years restored from saves made before the tag existed.
export const IMPORTANT_EVENT_LABEL='重要イベント';

// The heading's text without the tag, for code that finds a card by its title (undefined without a heading).
export function headingText(heading){
  const tag=heading?.querySelector(':scope>.event-important');
  if(!tag)return heading?.textContent;
  const copy=heading.cloneNode(true);copy.querySelector(':scope>.event-important').remove();return copy.textContent;
}

export function markImportantCards(root){
  if(!root?.querySelectorAll)return;
  const cards=[...(root.matches?.('.card.gold')?[root]:[]),...root.querySelectorAll('.card.gold')];
  for(const card of cards){
    const heading=card.querySelector(':scope>h4');
    if(!heading||heading.querySelector(':scope>.event-important'))continue;
    const doc=heading.ownerDocument,tag=doc.createElement('span'),star=doc.createElement('span'),label=doc.createElement('span');
    tag.className='event-important';
    star.setAttribute('aria-hidden','true');star.textContent='★';
    label.className='event-important-label';label.textContent=IMPORTANT_EVENT_LABEL;
    tag.append(star,label);heading.prepend(tag);
  }
}
