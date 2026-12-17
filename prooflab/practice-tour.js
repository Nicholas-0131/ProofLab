// A self-contained walkthrough. Only "Try this example" creates a project.
(function(){
  'use strict'
  const copy={
    intro:'从已知条件出发|Start with what you know|仮定から始める',
    input:'原命题里写要证明的结论。在「更多选项」中，每行填一条已知条件。也可以直接选一道例题。|Enter the goal in the problem box. Under More options, put one assumption per line. You can also pick an example.|命題欄に目標を入力し、「その他の設定」で仮定を一行ずつ書きます。例題を選んでもかまいません。',
    first:'选中 $x>2$，点「添加推论」。在「数学陈述」中写 $x-2>0$ 并保存。这里已帮你填好，点下方按钮试试。|Select $x>2$ and choose Add consequence. Enter $x-2>0$ in Statement and save it. We’ve filled it in here. Try the button below.|$x>2$ を選んで「推論を追加」を押し、「数学的主張」に $x-2>0$ を入力して保存します。ここでは入力済みです。下のボタンを押してみましょう。',
    second:'把推论连到目标|Link the new step to the goal|推論を目標につなぐ',
    link:'正数的平方为正。选中刚添加的 $x-2>0$，点「连接到目标」。箭头从依据指向结论。|A positive number has a positive square. Select $x-2>0$ and choose Link to goal. Each arrow points from a reason to its conclusion.|正の数の平方は正です。追加した $x-2>0$ を選んで「目標に接続」を押します。矢印は根拠から結論へ向かいます。',
    third:'确认目标已证明|Mark the goal complete|目標を完了にする',
    done:'连线后会选中目标。确认每一步的理由都写清楚了，再点「标为已完成」。如果卡住，可以选中目标查看提示或添加子目标。|Linking selects the goal. Once each step is justified, choose Mark complete. If you get stuck, select a goal to ask for a hint or add a subgoal.|接続すると目標が選ばれます。各手順の根拠を確かめて「完了にする」を押します。困ったら目標を選び、ヒントを見たり部分目標を追加したりできます。',
    fourth:'检查有没有漏掉的步骤|Look for missing steps|手順の抜けを探す',
    inspect:'点顶部的「✓ 检查结构」，查找缺失的连线和尚未完成的步骤。数学推理是否正确，仍需自己核对。|Use ✓ Check structure in the top bar to find missing links and unfinished steps. Review the mathematics yourself.|上部の「✓ 構造を確認」で接続の抜けや未完成の手順を探します。数学的に正しいかどうかは自分で確かめてください。',
    finish:'已知条件已连到目标|The goal is connected|仮定から目標までつながりました',
    more:'你已走完一次练习。可以自己再做一遍，或关闭教程继续自己的题目。练习会自动保存在当前浏览器。|You’ve finished the walkthrough. Try this proof on your own or return to your problem. Practice projects save in this browser.|チュートリアルが終わりました。同じ問題を自分で解くか、元の問題に戻れます。練習はこのブラウザに自動保存されます。',
    back:'上一步|Previous|戻る',
    skip:'跳过教程|Skip tour|スキップ',
    exit:'返回练习|Back to practice|練習に戻る',
    try:'用这道题练习|Try this example|この問題で練習する',
    mobile:'手机上选中节点后，点底部「{details}」操作。|On mobile, select a node and tap {details} below.|スマホではノードを選び、下の「{details}」を押します。',
    example:'正数的平方|The square of a positive number|正の数の平方',
    claim:'设实数 $x>2$，证明 $(x-2)^2>0$。|Let $x>2$ be real. Prove $(x-2)^2>0$.|実数 $x>2$ に対し、$(x-2)^2>0$ を示せ。'
  }
  const steps=[
    ['intro','first','forward','add'],
    ['second','link','connect','arrow'],
    ['third','done','done','check'],
    ['fourth','inspect','check','check'],
    ['finish','more','try','guide']
  ]
  const tri=key=>copy[key].split('|')
  const exercise={
    id:'tour-square',title:tri('example'),problem:tri('claim'),mode:'guide',prefs:{},
    hints:[
      ['观察被平方的式子 $x-2$。它和已知条件有什么联系？','How is the expression $x-2$ related to the given inequality?','平方する式 $x-2$ と仮定の関係を考えてみましょう。'],
      ['不等式两边同时减去同一个数，不等号方向不变。','Subtracting the same number from both sides preserves the inequality.','不等式の両辺から同じ数を引いても不等号の向きは変わりません。'],
      ['在 $x>2$ 两边都减去 $2$，判断 $x-2$ 的正负。','Subtract $2$ from both sides of $x>2$ to find the sign of $x-2$.','$x>2$ の両辺から $2$ を引き、$x-2$ の符号を調べます。'],
      ['把 $x-2>0$ 作为推论。两个正数相乘，积仍为正。','Add $x-2>0$ as a consequence. The product of two positive numbers is positive.','$x-2>0$ を推論として追加します。正の数どうしの積は正です。']
    ],
    nodes:[
      {id:'known',type:'hypothesis',title:ProofWords.hypothesis.split('|'),text:'$x>2$',latex:'x>2',from:[]},
      {id:'g',type:'goal',title:ProofWords.goal.split('|'),text:'$(x-2)^2>0$',latex:'(x-2)^2>0',from:[],pending:true}
    ],
    solution:[
      {id:'difference',type:'deduction',title:['两边同减 2','Subtract 2','両辺から 2 を引く'],
        text:'$x-2>2-2=0$',from:['known']},
      {id:'g',type:'conclusion',title:tri('example'),text:'$(x-2)^2=(x-2)(x-2)>0$',
        detail:['两个因子均为正。','Both factors are positive.','両方の因数が正です。'],from:['difference']}
    ]
  }
  window.PracticeTour=function({dialog,modal,t,tr,math,icons,launch}){
    const local=key=>tr(tri(key))
    function render(i){
      const [title,desc,action,icon]=steps[i]
      const finished=i===4
      const card=(type,expr,selected,empty=false)=>
        '<div class="pt-card pt-'+type+(selected?' pt-live':'')+(empty?' pt-blank':'')+'">'+
          '<span>'+t(type)+'</span><div>'+(empty?'?':math('$'+expr+'$'))+'</div>'+
          (type==='goal'&&i>=3?icons('check'):'')+'</div>'
      const arrow=on=>'<div aria-hidden="true" class="pt-line'+(on?' pt-joined':'')+'"></div>'
      const demo='<div class="pt-paper">'+card('hypothesis','x>2',i===0)+arrow(i>=1)+
        card('deduction','x-2>0',i===1,i===0)+arrow(i>=2)+card('goal','(x-2)^2>0',i===2)+'</div>'
      const progress='<div class="pt-progress" aria-hidden="true">'+[0,1,2,3].map(n=>
        '<i class="'+(n<=i?'pt-on':'')+'"></i>').join('')+'</div>'
      modal(t('tutorial'),'<div class="pl-tour" data-step="'+i+'">'+
        '<div class="pt-head"><h3 tabindex="-1">'+local(title)+'</h3><small>'+Math.min(i+1,4)+' / 4</small></div>'+
        progress+demo+'<p>'+math(local(desc))+'</p>'+
        (i===0?'<p class="pl-muted">'+local('input')+'</p>':'')+
        (i<=2?'<p class="pl-muted pt-mobile">'+local('mobile').replace('{details}',t('details'))+'</p>':'')+
        '<div class="pt-actions">'+
          (i&&!finished?'<button type="button" class="pl-btn quiet" data-tour-back>'+icons('back')+local('back')+'</button>':
          '<button type="button" class="pl-btn quiet" data-act="close">'+local(finished?'exit':'skip')+'</button>')+
          '<button type="button" class="pl-btn primary" '+(finished?'data-tour-try':'data-tour-next')+'>'+
          icons(icon)+(finished?local('try'):t(action))+'</button></div></div>')
      dialog.querySelector('.pt-head h3').focus({preventScroll:true})
      const prev=dialog.querySelector('[data-tour-back]')
      if(prev)prev.onclick=()=>render(i-1)
      if(finished)dialog.querySelector('[data-tour-try]').onclick=()=>{dialog.close();launch(exercise)}
      else dialog.querySelector('[data-tour-next]').onclick=()=>render(i+1)
    }
    render(0)
  }
  window.PracticeTour.example=exercise
})()
