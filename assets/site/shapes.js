window.PM=(function(){
var SHP={cookie9:[9,.055],sunny:[8,.105],flower:[6,.13],clover:[4,.15],burst:[10,.085],gem:[7,.09],pent:[5,.07],tri:[3,.14],cookie12:[12,.04],squircle:[4,0]},NP=72;
function rad(n){var d=SHP[n]||SHP.cookie9,r=[],k,t,c,q;if(n==='squircle'){for(k=0;k<NP;k++){t=2*Math.PI*k/NP;c=Math.abs(Math.cos(t));q=Math.abs(Math.sin(t));r.push(1/Math.pow(Math.pow(c,4)+Math.pow(q,4),.25)/Math.pow(2,.25))}return r}for(k=0;k<NP;k++){t=2*Math.PI*k/NP;r.push((1+d[1]*Math.cos(d[0]*(t+Math.PI/2)))/(1+d[1]))}return r}
function pathOf(r){var P=[],k,t,a,b,c,e,d;for(k=0;k<NP;k++){t=2*Math.PI*k/NP;P.push([.96*r[k]*Math.cos(t),.96*r[k]*Math.sin(t)])}
d='M'+P[0][0].toFixed(3)+','+P[0][1].toFixed(3);
for(k=0;k<NP;k++){a=P[(k+NP-1)%NP];b=P[k];c=P[(k+1)%NP];e=P[(k+2)%NP];
d+='C'+(b[0]+(c[0]-a[0])/6).toFixed(3)+','+(b[1]+(c[1]-a[1])/6).toFixed(3)+' '+(c[0]-(e[0]-b[0])/6).toFixed(3)+','+(c[1]-(e[1]-b[1])/6).toFixed(3)+' '+c[0].toFixed(3)+','+c[1].toFixed(3)}
return d+'Z'}
function Morph(p,name){this.p=p;this.cur=rad(name);this.raf=0}
Morph.prototype.to=function(name,ms){var self=this,from=this.cur.slice(),to=rad(name),t0=performance.now();cancelAnimationFrame(this.raf);
if(!ms){this.cur=to;this.p.setAttribute('d',pathOf(to));return}
(function step(now){var u=Math.min(1,(now-t0)/ms),q=u-1,e=1+2.2*q*q*q+1.2*q*q,k;
for(k=0;k<NP;k++)self.cur[k]=from[k]+(to[k]-from[k])*e;
self.p.setAttribute('d',pathOf(self.cur));if(u<1)self.raf=requestAnimationFrame(step)})(t0)};
return {SHP:SHP,NP:NP,rad:rad,pathOf:pathOf,Morph:Morph}
})();
