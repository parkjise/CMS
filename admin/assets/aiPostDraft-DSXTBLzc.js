const p=n=>n.split(`
`).flatMap((t,e)=>[...e>0?[{type:"hardBreak"}]:[],...t?[{type:"text",text:t}]:[]]);function a(n){return n.flatMap(t=>{if(t.type==="ul"){const e=t.items.filter(r=>r.trim());return e.length?[{type:"bulletList",content:e.map(r=>({type:"listItem",content:[{type:"paragraph",content:p(r)}]}))}]:[]}return t.text.trim()?[{type:"paragraph",content:p(t.text)}]:[]})}export{a as d};
