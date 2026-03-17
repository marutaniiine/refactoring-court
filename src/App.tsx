import { useState, useCallback } from 'react'
import type { RefactoringCase, Verdict } from './data/cases'
import { cases } from './data/cases'
import './App.css'

type Screen = 'home' | 'trial' | 'verdict' | 'result'

interface TrialResult {
  caseData: RefactoringCase
  userVerdict: Verdict
  correct: boolean
  timeMs: number
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const TRIAL_COUNT = 10

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [trialList, setTrialList] = useState<RefactoringCase[]>([])
  const [current, setCurrent] = useState(0)
  const [results, setResults] = useState<TrialResult[]>([])
  const [pendingVerdict, setPendingVerdict] = useState<Verdict | null>(null)
  const [startTime, setStartTime] = useState(0)
  const [showEvidence, setShowEvidence] = useState(false)
  const [filterDiff, setFilterDiff] = useState<0 | 1 | 2 | 3>(0)

  const startTrial = useCallback(() => {
    const pool = filterDiff === 0 ? cases : cases.filter(c => c.difficulty <= filterDiff)
    const selected = shuffleArray(pool).slice(0, Math.min(TRIAL_COUNT, pool.length))
    setTrialList(selected)
    setCurrent(0)
    setResults([])
    setPendingVerdict(null)
    setShowEvidence(false)
    setStartTime(Date.now())
    setScreen('trial')
  }, [filterDiff])

  const handleVerdict = useCallback((verdict: Verdict) => {
    const elapsed = Date.now() - startTime
    const caseData = trialList[current]
    const correct = verdict === caseData.verdict
    setPendingVerdict(verdict)
    setResults(prev => [...prev, { caseData, userVerdict: verdict, correct, timeMs: elapsed }])
    setScreen('verdict')
  }, [trialList, current, startTime])

  const nextTrial = useCallback(() => {
    const next = current + 1
    if (next >= trialList.length) {
      setScreen('result')
      return
    }
    setCurrent(next)
    setPendingVerdict(null)
    setShowEvidence(false)
    setStartTime(Date.now())
    setScreen('trial')
  }, [current, trialList])

  const score = results.filter(r => r.correct).length
  const totalTrials = trialList.length || TRIAL_COUNT

  if (screen === 'result') {
    const pct = Math.round((score / totalTrials) * 100)
    const rank = pct >= 90 ? { label: '最高裁判事', color: '#f0c040', icon: '⚖️' } :
      pct >= 70 ? { label: '高裁判事', color: '#7c9ef8', icon: '🔍' } :
      pct >= 50 ? { label: '検事補', color: '#7ecf8a', icon: '📋' } :
      { label: '実習生', color: '#f07890', icon: '📚' }

    const notEquivCorrect = results.filter(r => r.caseData.verdict === 'not-equivalent' && r.correct).length
    const equivCorrect = results.filter(r => r.caseData.verdict === 'equivalent' && r.correct).length
    const notEquivTotal = results.filter(r => r.caseData.verdict === 'not-equivalent').length
    const equivTotal = results.filter(r => r.caseData.verdict === 'equivalent').length

    return (
      <div className="app">
        <div className="result-view">
          <div className="result-rank" style={{ color: rank.color }}>
            <div className="rank-icon">{rank.icon}</div>
            <div className="rank-label">称号：{rank.label}</div>
          </div>
          <div className="score-big">
            <span className="score-num">{score}</span>
            <span className="score-denom"> / {totalTrials}</span>
          </div>
          <div className="score-bar-wrap">
            <div className="score-bar" style={{ width: `${pct}%`, background: rank.color }} />
          </div>

          <div className="stat-grid">
            <div className="stat-box">
              <div className="stat-val">{equivTotal > 0 ? Math.round(equivCorrect / equivTotal * 100) : 0}%</div>
              <div className="stat-key">等価を正解</div>
            </div>
            <div className="stat-box">
              <div className="stat-val">{notEquivTotal > 0 ? Math.round(notEquivCorrect / notEquivTotal * 100) : 0}%</div>
              <div className="stat-key">非等価を正解</div>
            </div>
            <div className="stat-box">
              <div className="stat-val">{results.length > 0 ? Math.round(results.reduce((a, r) => a + r.timeMs, 0) / results.length / 1000) : 0}秒</div>
              <div className="stat-key">平均判決時間</div>
            </div>
          </div>

          <div className="result-list">
            {results.map((r, i) => (
              <div key={i} className={`res-item ${r.correct ? 'correct' : 'wrong'}`}>
                <span className="res-icon">{r.correct ? '✓' : '✗'}</span>
                <div className="res-body">
                  <div className="res-title">{r.caseData.title}</div>
                  <div className="res-detail">
                    正解: <span className={r.caseData.verdict === 'equivalent' ? 'tag-eq' : 'tag-neq'}>
                      {r.caseData.verdict === 'equivalent' ? '同値' : '非同値'}
                    </span>
                    <span className="res-cat">{r.caseData.category}</span>
                  </div>
                </div>
                <span className={`diff-badge diff-${r.caseData.difficulty}`}>{'★'.repeat(r.caseData.difficulty)}</span>
              </div>
            ))}
          </div>

          <div className="result-actions">
            <button className="btn-primary" onClick={startTrial}>もう一度</button>
            <button className="btn-sec" onClick={() => setScreen('home')}>ホームへ</button>
          </div>
        </div>
      </div>
    )
  }

  if (screen === 'verdict') {
    const last = results[results.length - 1]
    if (!last) return null
    const c = last.caseData

    return (
      <div className="app">
        <div className="verdict-view">
          <div className={`verdict-banner ${last.correct ? 'correct' : 'wrong'}`}>
            <div className="vb-icon">{last.correct ? '⚖️ 正しい判決！' : '🔨 判決覆る！'}</div>
            <div className="vb-sub">
              正解：<strong className={c.verdict === 'equivalent' ? 'tag-eq' : 'tag-neq'}>
                {c.verdict === 'equivalent' ? '同値' : '非同値'}
              </strong>
              {' '}あなたの判決：<strong className={pendingVerdict === 'equivalent' ? 'tag-eq' : 'tag-neq'}>
                {pendingVerdict === 'equivalent' ? '同値' : '非同値'}
              </strong>
            </div>
          </div>

          <div className="verdict-case">
            <div className="vc-header">
              <span className="vc-num">事件 {current + 1}</span>
              <h2>{c.title}</h2>
              <span className={`diff-badge diff-${c.difficulty}`}>{'★'.repeat(c.difficulty)}</span>
            </div>

            <div className="code-compare">
              <div className="code-panel before">
                <div className="cp-label">BEFORE</div>
                <pre><code>{c.before}</code></pre>
              </div>
              <div className="code-panel after">
                <div className="cp-label">AFTER</div>
                <pre><code>{c.after}</code></pre>
              </div>
            </div>

            <div className={`reason-box ${last.correct ? 'reason-ok' : 'reason-fail'}`}>
              <h3>判決理由</h3>
              <p>{c.reason}</p>
            </div>

            <button
              className="evidence-toggle"
              onClick={() => setShowEvidence(e => !e)}
            >
              {showEvidence ? '▼ 証拠を隠す' : '▶ 隠されていたバグ・証拠を見る'}
            </button>

            {showEvidence && (
              <div className="evidence-box">
                <h3>🔍 証拠・見逃しポイント</h3>
                <p>{c.hiddenBug}</p>
                <div className="test-cases">
                  <h4>テストケース</h4>
                  {c.testCases.map((tc, i) => (
                    <div key={i} className="tc-row">
                      <span className="tc-input">入力: <code>{tc.input}</code></span>
                      <span className="tc-expected">期待値: <code>{tc.expected}</code></span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="verdict-actions">
            <div className="progress-hint">{current + 1} / {trialList.length}</div>
            <button className="btn-primary" onClick={nextTrial}>
              {current + 1 >= trialList.length ? '判決文を読む（結果へ）' : '次の事件へ →'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (screen === 'trial') {
    const c = trialList[current]
    const progress = ((current) / trialList.length) * 100

    return (
      <div className="app">
        <div className="trial-view">
          <div className="trial-header">
            <div className="progress-wrap">
              <div className="progress-bar" style={{ width: `${progress}%` }} />
            </div>
            <div className="trial-meta">
              <span className="trial-num">事件 {current + 1} / {trialList.length}</span>
              <span className="trial-score">正解: {score}</span>
              <span className={`diff-badge diff-${c.difficulty}`}>{'★'.repeat(c.difficulty)}</span>
            </div>
          </div>

          <div className="trial-body">
            <div className="case-header">
              <div className="cat-badge">{c.category}</div>
              <h2>{c.title}</h2>
              <p className="case-desc">{c.description}</p>
            </div>

            <div className="code-compare">
              <div className="code-panel before">
                <div className="cp-label">BEFORE（リファクタリング前）</div>
                <pre><code>{c.before}</code></pre>
              </div>
              <div className="code-panel after">
                <div className="cp-label">AFTER（リファクタリング後）</div>
                <pre><code>{c.after}</code></pre>
              </div>
            </div>

            <div className="verdict-question">
              <div className="vq-title">⚖️ この Before/After は同値ですか？</div>
              <div className="verdict-btns">
                <button
                  className="verdict-btn equiv"
                  onClick={() => handleVerdict('equivalent')}
                >
                  <span className="vb-main">同値（等価）</span>
                  <span className="vb-sub-text">動作は完全に同じ</span>
                </button>
                <button
                  className="verdict-btn not-equiv"
                  onClick={() => handleVerdict('not-equivalent')}
                >
                  <span className="vb-main">非同値（非等価）</span>
                  <span className="vb-sub-text">動作が異なるケースがある</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Home
  const equivCount = cases.filter(c => c.verdict === 'equivalent').length
  const notEquivCount = cases.filter(c => c.verdict === 'not-equivalent').length

  return (
    <div className="app">
      <div className="home-view">
        <div className="home-hero">
          <div className="hero-gavel">⚖️</div>
          <h1>リファクタリング法廷</h1>
          <p className="hero-sub">Before/After のコードを見て「同値か非同値か」を判決せよ</p>
        </div>

        <div className="home-desc">
          <div className="desc-item">
            <span className="desc-icon">🔍</span>
            <div>
              <strong>証拠を読む</strong>
              <p>リファクタリング前後のコードを詳細に比較</p>
            </div>
          </div>
          <div className="desc-item">
            <span className="desc-icon">⚖️</span>
            <div>
              <strong>判決を下す</strong>
              <p>「同値」か「非同値」かを宣告。エッジケースが鍵</p>
            </div>
          </div>
          <div className="desc-item">
            <span className="desc-icon">📋</span>
            <div>
              <strong>理由を学ぶ</strong>
              <p>判決後に隠されていたバグ・証拠が明かされる</p>
            </div>
          </div>
        </div>

        <div className="home-settings">
          <h3>難易度フィルター</h3>
          <div className="diff-filter">
            {([0, 1, 2, 3] as const).map(d => (
              <button
                key={d}
                className={`diff-btn ${filterDiff === d ? 'active' : ''}`}
                onClick={() => setFilterDiff(d)}
              >
                {d === 0 ? 'すべて' : d === 1 ? '★ 入門' : d === 2 ? '★★ 標準' : '★★★ 上級'}
              </button>
            ))}
          </div>
          <div className="pool-info">
            対象: {filterDiff === 0 ? cases.length : cases.filter(c => c.difficulty <= filterDiff).length}件
          </div>
        </div>

        <button className="btn-start" onClick={startTrial}>裁判を開廷する</button>

        <div className="home-stats">
          <div className="stat-card">
            <div className="sc-num">{cases.length}</div>
            <div className="sc-label">収録事件数</div>
          </div>
          <div className="stat-card">
            <div className="sc-num">{equivCount}</div>
            <div className="sc-label">同値（罠！）</div>
          </div>
          <div className="stat-card">
            <div className="sc-num">{notEquivCount}</div>
            <div className="sc-label">隠れたバグあり</div>
          </div>
        </div>
      </div>
    </div>
  )
}
