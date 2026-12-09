/* world/game/learn.js: a small, deterministic predictor for the game (docs/GAME-DESIGN.md). Pure code: no DOM, no network, no storage, no randomness.
   It fits a logistic regression with batch gradient descent on standardized features, so the same rows always give the same model.
   It predicts one thing: how likely a row's label is 1 (in the autopilot loop, "this house holds the crown at the next season boundary").
   Scores: brier (mean squared error of the probability, lower is better), auc (chance a random positive outranks a random negative, 0.5 is no skill)
   and skill (1 minus brier over the brier of always predicting the base rate; above 0 means better than the base rate).
   Everything it predicts is about the simulation. Loads as window.WorldGameLearn and with require() in Node. Tests: node --test "tools/world_game/*.test.js" */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.WorldGameLearn=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
function sigmoid(z){return z>=0?1/(1+Math.exp(-z)):Math.exp(z)/(1+Math.exp(z));}
function finiteRows(X,y){var i,j;if(!Array.isArray(X)||!X.length||X.length!==y.length)throw new Error("fit needs matching, non-empty X and y");
 for(i=0;i<X.length;i++){if(!Array.isArray(X[i])||X[i].length!==X[0].length)throw new Error("rows must have the same length");
  for(j=0;j<X[i].length;j++)if(!isFinite(X[i][j]))throw new Error("feature is not a finite number at row "+i);if(y[i]!==0&&y[i]!==1)throw new Error("labels must be 0 or 1");}}
function standardize(X){var n=X.length,d=X[0].length,mu=new Array(d).fill(0),sd=new Array(d).fill(0),i,j;
 for(i=0;i<n;i++)for(j=0;j<d;j++)mu[j]+=X[i][j]/n;
 for(i=0;i<n;i++)for(j=0;j<d;j++)sd[j]+=Math.pow(X[i][j]-mu[j],2)/n;
 for(j=0;j<d;j++)sd[j]=Math.sqrt(sd[j])||1;return {mu:mu,sd:sd};}
function fit(X,y,o){finiteRows(X,y);o=o||{};var n=X.length,d=X[0].length,iters=o.iters||300,lr=o.lr||0.5,l2=o.l2===undefined?0.01:o.l2,st=standardize(X),w=new Array(d).fill(0),b=0,it,i,j,g,gb,z,e,Z;
 Z=X.map(function(r){return r.map(function(v,k){return (v-st.mu[k])/st.sd[k];});});
 for(it=0;it<iters;it++){g=new Array(d).fill(0);gb=0;
  for(i=0;i<n;i++){z=b;for(j=0;j<d;j++)z+=w[j]*Z[i][j];e=sigmoid(z)-y[i];gb+=e/n;for(j=0;j<d;j++)g[j]+=e*Z[i][j]/n;}
  b-=lr*gb;for(j=0;j<d;j++)w[j]-=lr*(g[j]+l2*w[j]);}
 return {w:w,b:b,mu:st.mu,sd:st.sd};}
function predict(m,x){var z=m.b,j;for(j=0;j<m.w.length;j++)z+=m.w[j]*((x[j]-m.mu[j])/m.sd[j]);return sigmoid(z);}
function brier(m,X,y){var s=0,i,p;for(i=0;i<X.length;i++){p=predict(m,X[i]);s+=(p-y[i])*(p-y[i]);}return s/X.length;}
function baseBrier(y){var r=0,i;for(i=0;i<y.length;i++)r+=y[i];r/=y.length;return r*(1-r);}
function auc(m,X,y){var pos=[],neg=[],i,j,w=0,p;for(i=0;i<X.length;i++){p=predict(m,X[i]);if(y[i]===1)pos.push(p);else neg.push(p);}
 if(!pos.length||!neg.length)return 0.5;for(i=0;i<pos.length;i++)for(j=0;j<neg.length;j++)w+=pos[i]>neg[j]?1:pos[i]===neg[j]?0.5:0;return w/(pos.length*neg.length);}
function score(m,X,y){var b=brier(m,X,y),bb=baseBrier(y);return {n:X.length,brier:b,baseBrier:bb,skill:bb>0?1-b/bb:0,auc:auc(m,X,y)};}
return {sigmoid:sigmoid,fit:fit,predict:predict,brier:brier,auc:auc,score:score};
});
