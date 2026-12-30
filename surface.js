// Height gradient in horizontal local metres. The rendered road is y(s,x)
// = centre height - bank(s)*x + ramp(s,x), including branch geometry.
// Use the same sampler for contact orientation and gravity in both directions.
export function surfaceGradient(at,ramp,s,x,p=at(s)){
 const h=.16,k=Math.max(.45,1-p.curve*x),metric=p.metric||1;
 const bankRate=x===0?0:(p.bankRate??(at(s+h).bank-at(s-h).bank)/(2*h))/metric;
 const rampGrade=(ramp(s+h,x)-ramp(s-h,x))/(2*h*metric);
 const rampSide=(ramp(s,x+h)-ramp(s,x-h))/(2*h);
 return {grade:((p.heightRate??p.slope*metric)/metric-x*bankRate+rampGrade)/k,cross:-p.bank+rampSide,k,metric};
}
// Rolling solid sphere: gravity projected onto the local tangent plane.
// Longitudinal speed is measured along the grade; lateral x is horizontal.
export function surfaceGravity({grade,cross}){
 const g=9.81/(1.4*(1+grade*grade+cross*cross));
 return {forward:-g*grade*Math.hypot(1,grade),side:-g*cross};
}

