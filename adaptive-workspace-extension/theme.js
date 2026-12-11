export const PRESETS={
 forest:{accent:'#245d4e',background:'#f4f6f2'},
 ocean:{accent:'#225b9a',background:'#f1f5fb'},
 lavender:{accent:'#7350a1',background:'#f6f2fa'},
 sunset:{accent:'#a3452e',background:'#fcf4ec'},
 midnight:{accent:'#85c9b3',background:'#14201e'}
};
export function isColor(v){return typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);}
export function luminance(hex){const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function ink(bg){return contrast(bg,'#ffffff')>contrast(bg,'#17211e')?'#ffffff':'#17211e';}
export function themeVars(theme){
 const t=isColor(theme?.accent)&&isColor(theme?.background)?theme:PRESETS.forest;
 const dark=luminance(t.background)<.2;
 // Use high-contrast text on arbitrary chosen colors; retain a separate legible link color.
 return {'--accent':t.accent,'--bg':t.background,'--ink':ink(t.background),'--button-ink':ink(t.accent),'--surface':dark?'#23312d':'#ffffff','--surface-ink':dark?'#f0f5ef':'#17211e','--muted':dark?'#c1cec5':'#53645a','--border':dark?'#52665b':'#cdd9ce','--soft':dark?'#33473d':'#e7eee5','--link':dark?'#b7e4cd':'#245d4e'};
}
