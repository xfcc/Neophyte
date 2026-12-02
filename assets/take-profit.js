/* Private viewer extension. Loaded only by the local entry point. */
(() => {
  'use strict';
  const privacy = window.NeophyteTakeProfitPrivacy;
  const e = window.Neophyte2.escape;
  const tab = document.createElement('a');
  tab.className = 'view-tab';
  tab.href = '#take-profit';
  tab.dataset.v2Tab = 'take-profit';
  tab.textContent = '交易止盈';
  document.querySelector('.view-tabs').append(tab);

  const panel = document.createElement('section');
  panel.hidden = true;
  panel.dataset.v2Panel = 'take-profit';
  panel.className = 'tp-board';
  document.querySelector('.v2-footer').before(panel);
  let data, productType = 'funds', category = '', request = 0;
  const classes = {equity:'股票基金', bond:'债券基金', gold:'黄金基金', cash:'现金类基金', unknown:'未分类'};
  const percent = (v,signed=false) => Number.isFinite(v)
    ? (signed && v>0 ? '+' : '')+v.toFixed(2)+'%' : '—';

  function profitValue(value) {
    const text = percent(value, true);
    if (!Number.isFinite(value)) return text;
    if (!/[1-9]/.test(text)) return '0.00%';
    return '<span class="' + (value > 0 ? 'v2-up' : 'v2-down') + '">' + text + '</span>';
  }

  function statusCell(lot,n,threshold) {
    let label='未达成', kind='waiting';
    if(privacy && !lot?.states) return '<td>***</td>';
    if(productType==='stocks'){
      kind=lot?.states?.[n-1];
      if(kind!=='hit' && kind!=='waiting') return '<td title="缺少核对档位所需的收盘价">—</td>';
      label=kind==='hit'?'已达成':'未达成';
    }
    else if(lot.states) {
      kind = lot.states[n-1];
      if(kind==='unknown') return '<td title="缺少核对档位所需的记录">—</td>';
      label = {waiting:'未达成',hit:'已达成待止盈',done:'已止盈'}[kind];
    }
    else if(lot.executions.includes(n)) {label='已止盈';kind='done';}
    else if(lot.quarter_hits.some(q=>q.growth>=threshold)) {label='已达成待止盈';kind='hit';}
    else if(lot.uncertain) return '<td title="缺少核对档位所需的记录">—</td>';
    return '<td><span class="tp-state '+kind+'">'+label+'</span></td>';
  }
  function fundTable(fund) {
    const lots=data.lots.filter(l=>l.code===fund.code);
    const heading='tp-fund-'+fund.code;
    const levels=fund.thresholds;
    const body=lots.map(lot=>{
      const detail=privacy ? privacy.detail(fund.code,lot.number) : lot;
      const day=detail ? e(detail.day||'待核实') : '***';
      const pnl=detail ? profitValue(detail.pnl) : '***';
      return '<tr><th scope="row">第 '+lot.number+' 笔<small>'+day+'</small></th>'+
      '<td>'+percent(lot.weight)+'</td><td>'+pnl+'</td>'+
      levels.map((threshold,i)=>statusCell(detail,i+1,threshold)).join('')+'</tr>';}).join('');
    if(!levels.length)return '<section class="tp-fund"><h2>'+e(fund.name)+'</h2><p>尚未配置止盈档位</p></section>';
    return '<section class="tp-fund"><h2 id="'+e(heading)+'">'+e(fund.name)+' <small>全账户占比 '+window.Neophyte2.percent(fund.global_weight)+'</small></h2>'+
      '<div class="tp-scroll" tabindex="0" role="region" aria-labelledby="'+e(heading)+'"><table aria-labelledby="'+e(heading)+'"><thead><tr>'+
      '<th scope="col">交易笔数</th><th scope="col">仓位比例</th><th scope="col">持仓盈亏</th>'+
      levels.map((threshold,i)=>'<th scope="col">第 '+(i+1)+' 档<small>+'+threshold+'%</small></th>').join('')+
      '</tr></thead><tbody>'+(body||'<tr><td class="tp-empty" colspan="'+(3+levels.length)+'">暂无逐笔'+(productType==='stocks'?'买入':'申购')+'记录</td></tr>')+'</tbody></table></div></section>';
  }
  function render() {
    const groupKey=f=>f.asset_class+':'+(f.subgroup||'');
    const groups=Object.keys(classes).flatMap(assetClass=>{
      const funds=data.funds.filter(f=>f.asset_class===assetClass);
      const distinct=[...new Map(funds.map(f=>[groupKey(f),f])).values()];
      return window.Neophyte2.sortSubgroups(distinct,assetClass,groupKey);
    });
    if(!groups.some(f=>groupKey(f)===category))category=groups.length?groupKey(groups[0]):'';
    const sorted=window.Neophyte2.sortRows((productType==='stocks' ? (data.stocks||[]) : data.funds.filter(f=>groupKey(f)===category)),'global_weight');
    const tabs=groups.map(f=>{
      const key=groupKey(f);
      return '<button type="button" data-category="'+e(key)+'" aria-pressed="'+(category===key)+'">'+e(f.category||f.subgroup||classes[f.asset_class])+'</button>';
    }).join('');
    const productTabs=[['funds','基金'],['stocks','个股']].map(([key,label])=>
      '<button type="button" data-product="'+key+'" aria-pressed="'+(productType===key)+'">'+label+'</button>').join('');
    panel.innerHTML='<div class="tp-controls"><div class="allocation-range-tabs" role="group" aria-label="投资品类别">'+productTabs+'</div></div>'+
      (productType==='funds'?'<div class="tp-controls"><div class="allocation-range-tabs" role="group" aria-label="基金分类">'+tabs+'</div></div>'+
      '<p class="tp-help">仓位比例按该笔占本基金当前直持份额计算，含未拆分的旧仓。盈亏按含申购费成本计算。档位按季末净值判断，赎回确认后记为已止盈。</p>':'<p class="tp-help">持仓盈亏按原币收盘价相对该笔成交价计算，不含手续费和分红。按每日收盘涨幅监控，曾触及的档位标为已达成。</p>')+
      (productType==='stocks'&&!sorted.length?'<p>暂无直持个股</p>':'')+
      sorted.map(fundTable).join('');
  }
  panel.addEventListener('click',ev=>{
    const product=ev.target.closest('[data-product]');
    if(product){
      productType=product.dataset.product;
      render();
      panel.querySelector('[data-product][aria-pressed="true"]').focus();
      return;
    }
    const button=ev.target.closest('[data-category]');
    if(!button)return;
    category=button.dataset.category;
    render();
    panel.querySelector('[data-category][aria-pressed="true"]').focus();
  });
  window.NeophyteTakeProfit={refresh(){if(data)render();},async open(){
    const seq=++request;
    if(!data)panel.textContent='正在读取交易记录…';
    try{
      let payload;
      if(privacy) payload=await privacy.load();
      else {
      const resp=await fetch('./data/take-profit.json',{cache:'no-store'});
      if(!resp.ok)throw Error();
      payload=await resp.json();
      }
      if(seq!==request)return;
      data=payload;render();
    }catch{if(seq===request)panel.textContent='交易看板数据读取失败，请刷新页面。';}
  }};
})();
