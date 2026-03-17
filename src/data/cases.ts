export type Verdict = 'equivalent' | 'not-equivalent';

export interface TestCase {
  input: string;
  expected: string;
}

export interface RefactoringCase {
  id: string;
  title: string;
  description: string;
  before: string;
  after: string;
  verdict: Verdict;
  reason: string;
  hiddenBug: string;
  category: string;
  difficulty: 1 | 2 | 3;
  testCases: TestCase[];
}

export const cases: RefactoringCase[] = [
  {
    id: 'early-return-falsy',
    title: '早期リターンへのリファクタリング',
    description: 'ネストされたif文を早期リターンで書き直した。同値か？',
    before: `function process(user) {
  if (user) {
    if (user.active) {
      return user.name;
    }
  }
  return null;
}`,
    after: `function process(user) {
  if (!user) return null;
  if (!user.active) return null;
  return user.name;
}`,
    verdict: 'equivalent',
    reason: '両者のロジックは完全に等価です。早期リターンは可読性を上げる安全なリファクタリングです。',
    hiddenBug: 'バグなし：この変換は正しい。input が null/undefined/false の場合、どちらも null を返します。',
    category: '早期リターン',
    difficulty: 1,
    testCases: [
      { input: 'null', expected: 'null' },
      { input: '{active: false, name: "Alice"}', expected: 'null' },
      { input: '{active: true, name: "Alice"}', expected: '"Alice"' },
    ]
  },
  {
    id: 'default-param-side-effect',
    title: 'デフォルト引数の追加',
    description: 'undefined チェックをデフォルト引数に変換した。同値か？',
    before: `function greet(name) {
  if (name === undefined) {
    name = "World";
  }
  return "Hello, " + name + "!";
}`,
    after: `function greet(name = "World") {
  return "Hello, " + name + "!";
}`,
    verdict: 'equivalent' as Verdict,
    reason: '一見トリッキーですが、実は等価です。デフォルト引数は undefined のみに適用されます。null を渡した場合、Before も After も "Hello, null!" を返します。',
    hiddenBug: 'null と undefined の違いを理解していれば等価だと分かります。実はこのケースは「等価」です。null は undefined と別物なので、どちらも "Hello, null!" を返します。',
    category: 'デフォルト引数',
    difficulty: 2,
    testCases: [
      { input: 'undefined', expected: '"Hello, World!"' },
      { input: '"Alice"', expected: '"Hello, Alice!"' },
      { input: 'null', expected: '"Hello, null!"' },
    ]
  },
  {
    id: 'array-sort-mutation',
    title: '配列ソートのリファクタリング',
    description: 'for ループのソートを Array.sort() に変換した。同値か？',
    before: `function getTopScores(scores) {
  const sorted = [...scores];
  for (let i = 0; i < sorted.length - 1; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (sorted[j] > sorted[i]) {
        [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
      }
    }
  }
  return sorted.slice(0, 3);
}`,
    after: `function getTopScores(scores) {
  return scores.sort((a, b) => b - a).slice(0, 3);
}`,
    verdict: 'not-equivalent',
    reason: 'After は scores 配列を直接変更（破壊的ソート）します。Before はスプレッド演算子でコピーを作成するため元の配列は変化しません。呼び出し元の配列が変わるかどうかという副作用の違いがあります。',
    hiddenBug: '破壊的変更！After は元の scores 配列を直接変更します。Before は [...scores] でコピーを作るため元は変わりません。引数の配列が書き換えられるかどうかという副作用の違いがあります。',
    category: '副作用・破壊的変更',
    difficulty: 2,
    testCases: [
      { input: '[5, 2, 8, 1, 9, 3]', expected: '[9, 8, 5]（元配列は変更されない）' },
      { input: '[1, 2, 3]', expected: '[3, 2, 1]（元配列を変更するか否か）' },
    ]
  },
  {
    id: 'promise-async',
    title: 'Promise から async/await への変換',
    description: 'Promise チェーンを async/await に書き直した。同値か？',
    before: `function fetchUser(id) {
  return fetch("/api/users/" + id)
    .then(res => res.json())
    .then(data => data.name)
    .catch(err => null);
}`,
    after: `async function fetchUser(id) {
  try {
    const res = await fetch("/api/users/" + id);
    const data = await res.json();
    return data.name;
  } catch {
    return null;
  }
}`,
    verdict: 'equivalent',
    reason: '両者とも Promise を返し、成功時に data.name を、エラー時に null を返します。async/await は Promise チェーンのシンタックスシュガーであり、等価な変換です。',
    hiddenBug: 'バグなし：この変換は正しい。async 関数は常に Promise を返します。catch() の動作も try/catch と等価です。',
    category: '非同期処理',
    difficulty: 2,
    testCases: [
      { input: 'fetch 成功時', expected: 'data.name を返す Promise' },
      { input: 'fetch エラー時', expected: 'null を返す Promise' },
    ]
  },
  {
    id: 'integer-overflow',
    title: '乗算チェックのリファクタリング',
    description: '整数オーバーフロー対策のコードを短縮した。同値か？',
    before: `function safeMultiply(a, b) {
  if (a === 0 || b === 0) return 0;
  const result = a * b;
  if (result / a !== b) return null; // overflow check
  return result;
}`,
    after: `function safeMultiply(a, b) {
  const result = a * b;
  return result === Infinity || result === -Infinity ? null : result;
}`,
    verdict: 'not-equivalent',
    reason: 'JavaScriptの数値はIEEE 754の浮動小数点数です。整数オーバーフローは発生せず、代わりに精度の損失が起きます。Before は浮動小数点の精度損失を（不完全に）チェックしていますが、After は Infinity しかチェックしていません。Number.MAX_SAFE_INTEGER を超えた場合の動作が異なります。',
    hiddenBug: 'JavaScriptに整数オーバーフローはなく、浮動小数点精度の損失があります。After は Infinity チェックのみで、精度損失（例: 9007199254740993 * 2 の計算誤差）を検出できません。Beforeは一定の精度チェックをしていますが、After はこのケースで異なる結果を返します。',
    category: '数値・精度',
    difficulty: 3,
    testCases: [
      { input: '2, 3', expected: '6' },
      { input: '0, 999', expected: '0' },
      { input: '9007199254740993, 2', expected: 'Before: null可能性あり / After: 18014398509481986' },
    ]
  },
  {
    id: 'filter-map-chain',
    title: 'filter + map のリファクタリング',
    description: 'forEach を filter + map チェーンに変換した。同値か？',
    before: `function processItems(items) {
  const result = [];
  items.forEach(item => {
    if (item.active) {
      result.push(item.value * 2);
    }
  });
  return result;
}`,
    after: `function processItems(items) {
  return items
    .filter(item => item.active)
    .map(item => item.value * 2);
}`,
    verdict: 'equivalent',
    reason: '両者は完全に等価です。filter でアクティブなアイテムを絞り込み、map で値を2倍にする操作は、forEach + push と同じ結果を返します。関数型スタイルへの安全なリファクタリングです。',
    hiddenBug: 'バグなし：filter().map() は forEach + push と完全に等価です。元の配列は変更されず、同じ結果を返します。',
    category: '配列操作',
    difficulty: 1,
    testCases: [
      { input: '[{active: true, value: 5}, {active: false, value: 3}]', expected: '[10]' },
      { input: '[]', expected: '[]' },
    ]
  },
  {
    id: 'closure-loop',
    title: 'ループ内クロージャのリファクタリング',
    description: 'var を let に変えてクロージャバグを修正した。同値か？',
    before: `function makeCounters() {
  const counters = [];
  for (var i = 0; i < 3; i++) {
    counters.push(function() { return i; });
  }
  return counters;
}`,
    after: `function makeCounters() {
  const counters = [];
  for (let i = 0; i < 3; i++) {
    counters.push(function() { return i; });
  }
  return counters;
}`,
    verdict: 'not-equivalent',
    reason: 'Before は var（関数スコープ）を使っているため、ループ終了後に i は 3 になります。counters[0]() も counters[1]() も counters[2]() もすべて 3 を返します。After は let（ブロックスコープ）なので各イテレーションで独立した i が作られ、それぞれ 0, 1, 2 を返します。動作が根本的に異なります。',
    hiddenBug: 'クロージャと var/let のスコープの違い！Before は var でループが終わると i=3 になるため、全てのカウンターが 3 を返します。After の let は各ループで独立したスコープを作るため 0, 1, 2 を返します。「バグ修正」の変換ですが、等価ではありません。',
    category: 'スコープ・クロージャ',
    difficulty: 2,
    testCases: [
      { input: 'counters[0]()', expected: 'Before: 3 / After: 0' },
      { input: 'counters[1]()', expected: 'Before: 3 / After: 1' },
      { input: 'counters[2]()', expected: 'Before: 3 / After: 2' },
    ]
  },
  {
    id: 'string-concat',
    title: 'テンプレートリテラルへの変換',
    description: '文字列結合をテンプレートリテラルに変換した。同値か？',
    before: `function makeUrl(host, path, query) {
  return "https://" + host + "/" + path + "?" + query;
}`,
    after: `function makeUrl(host, path, query) {
  return \`https://\${host}/\${path}?\${query}\`;
}`,
    verdict: 'equivalent',
    reason: '両者は完全に等価です。テンプレートリテラルは文字列結合の読みやすいシンタックスシュガーです。null や undefined が渡された場合も、どちらも文字列 "null" や "undefined" に変換されます。',
    hiddenBug: 'バグなし：テンプレートリテラルは文字列結合と完全に等価です。型強制も同一（null → "null"）。',
    category: '文字列処理',
    difficulty: 1,
    testCases: [
      { input: '"example.com", "api/users", "id=1"', expected: '"https://example.com/api/users?id=1"' },
      { input: '"host", null, "q=a"', expected: '"https://host/null?q=a"' },
    ]
  },
  {
    id: 'recursive-to-loop',
    title: '再帰から反復へのリファクタリング',
    description: '再帰関数をループに変換した。同値か？',
    before: `function sumArray(arr, index = 0) {
  if (index >= arr.length) return 0;
  return arr[index] + sumArray(arr, index + 1);
}`,
    after: `function sumArray(arr) {
  let sum = 0;
  for (const item of arr) {
    sum += item;
  }
  return sum;
}`,
    verdict: 'equivalent',
    reason: '両者は完全に等価です。配列の全要素を合計するという動作は同一です。ループ版はスタックオーバーフローの危険がなく、大きな配列でも安全です。',
    hiddenBug: 'バグなし：この変換は正しい。ただしループ版の方が大きな配列に対して安全です（再帰版は深いスタックでスタックオーバーフローの可能性がある）。',
    category: '再帰・反復',
    difficulty: 1,
    testCases: [
      { input: '[1, 2, 3, 4, 5]', expected: '15' },
      { input: '[]', expected: '0' },
    ]
  },
  {
    id: 'null-propagation',
    title: 'オプショナルチェーンの導入',
    description: 'ネストしたnullチェックをオプショナルチェーンに変換した。同値か？',
    before: `function getCity(user) {
  if (user && user.address && user.address.city) {
    return user.address.city;
  }
  return "Unknown";
}`,
    after: `function getCity(user) {
  return user?.address?.city || "Unknown";
}`,
    verdict: 'not-equivalent',
    reason: 'Before は user.address.city が空文字列("")や 0 や false の場合でも city を返します。しかし After の || 演算子はこれらのファルシーな値を "Unknown" に置き換えてしまいます。nullish coalescing（??）を使えば等価になります。',
    hiddenBug: '|| vs ?? の罠！Before は city が "" や 0 などのファルシーな値でもそのまま返しますが、After は || を使っているためファルシーな値を "Unknown" に変換してしまいます。user?.address?.city ?? "Unknown" なら等価でした。',
    category: 'nullチェック・オプショナルチェーン',
    difficulty: 2,
    testCases: [
      { input: '{address: {city: "Tokyo"}}', expected: '"Tokyo"' },
      { input: 'null', expected: '"Unknown"' },
      { input: '{address: {city: ""}}', expected: 'Before: "" / After: "Unknown"（差異！）' },
    ]
  },
  {
    id: 'object-spread',
    title: 'Object.assign からスプレッドへ',
    description: 'Object.assign を スプレッド構文に変換した。同値か？',
    before: `function mergeConfig(defaults, overrides) {
  return Object.assign({}, defaults, overrides);
}`,
    after: `function mergeConfig(defaults, overrides) {
  return { ...defaults, ...overrides };
}`,
    verdict: 'equivalent',
    reason: '両者は完全に等価です。どちらも新しいオブジェクトを作り、defaults のプロパティを上書きしながら overrides をマージします。元のオブジェクトは変更されません。',
    hiddenBug: 'バグなし：スプレッド構文と Object.assign({}, ...) は等価です。どちらも浅いコピー（shallow copy）であり、ネストしたオブジェクトは参照コピーです。',
    category: 'オブジェクト操作',
    difficulty: 1,
    testCases: [
      { input: '{a: 1}, {b: 2}', expected: '{a: 1, b: 2}' },
      { input: '{a: 1}, {a: 2}', expected: '{a: 2}' },
    ]
  },
  {
    id: 'reduce-accumulator',
    title: 'reduce の initialValue 省略',
    description: 'reduce の初期値を省略するリファクタリング。同値か？',
    before: `function sum(numbers) {
  return numbers.reduce((acc, n) => acc + n, 0);
}`,
    after: `function sum(numbers) {
  return numbers.reduce((acc, n) => acc + n);
}`,
    verdict: 'not-equivalent',
    reason: 'Before は空の配列に対して 0 を返しますが、After は TypeError: Reduce of empty array with no initial value を投げます。また、Before は初期値が 0（数値）なので常に数値の和を計算しますが、After は最初の要素を acc の初期値として使います。',
    hiddenBug: '空配列に対してエラー！After は空配列 [] を渡すと TypeError をスローします。Before は 0 を返します。一見シンプルな最適化に見えますが、エッジケースの扱いが根本的に異なります。',
    category: '配列操作・エッジケース',
    difficulty: 2,
    testCases: [
      { input: '[1, 2, 3]', expected: '6' },
      { input: '[]', expected: 'Before: 0 / After: TypeError（差異！）' },
    ]
  },
  {
    id: 'memoize-reference',
    title: 'メモ化のリファクタリング',
    description: 'シンプルなメモ化実装をMapに変換した。同値か？',
    before: `function memoize(fn) {
  const cache = {};
  return function(key) {
    if (cache[key] !== undefined) return cache[key];
    cache[key] = fn(key);
    return cache[key];
  };
}`,
    after: `function memoize(fn) {
  const cache = new Map();
  return function(key) {
    if (cache.has(key)) return cache.get(key);
    const result = fn(key);
    cache.set(key, result);
    return result;
  };
}`,
    verdict: 'not-equivalent',
    reason: 'Before は fn(key) が undefined を返した場合にキャッシュが効かず毎回再計算します（undefined !== undefined は false なので実は等価ですが...）。いいえ、実は Before は fn() が undefined を返すとキャッシュされません（cache[key] !== undefined は false → 再計算）。After は has() で正しく判定するのでキャッシュされます。fn が副作用を持つ場合に動作が異なります。',
    hiddenBug: 'Before は fn(key) が undefined を返した場合、キャッシュに保存はされますが cache[key] !== undefined が false になるため、次の呼び出しでも fn を再実行します。After は has() でキャッシュの有無を正しく判定するため、undefined もキャッシュされます。副作用を持つ関数をメモ化する場合に動作が異なります。',
    category: 'キャッシュ・メモ化',
    difficulty: 3,
    testCases: [
      { input: 'fn が 42 を返す場合', expected: '2回目以降はキャッシュ使用（等価）' },
      { input: 'fn が undefined を返す場合', expected: 'Before: 毎回 fn 実行 / After: キャッシュ使用（差異！）' },
    ]
  },
  {
    id: 'date-comparison',
    title: '日付比較のリファクタリング',
    description: '日付の比較方法を変更した。同値か？',
    before: `function isExpired(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  return now > date;
}`,
    after: `function isExpired(dateStr) {
  const timestamp = Date.parse(dateStr);
  return Date.now() > timestamp;
}`,
    verdict: 'equivalent',
    reason: '両者は等価です。Date オブジェクトの比較（>）は内部的にタイムスタンプ（ミリ秒）を比較します。Date.now() と new Date() を使ったタイムスタンプ比較も同じ結果になります。',
    hiddenBug: 'バグなし：両者とも現在時刻と指定日時のタイムスタンプを比較します。Date の > 演算子は自動的に valueOf()（= getTime()）を呼び出すため、数値との比較と等価です。',
    category: '日付・時刻',
    difficulty: 2,
    testCases: [
      { input: '"2020-01-01"', expected: 'true（過去）' },
      { input: '"2099-12-31"', expected: 'false（未来）' },
    ]
  },
  {
    id: 'string-compare-case',
    title: '文字列比較の大文字化処理',
    description: '大文字/小文字を無視した比較のリファクタリング。同値か？',
    before: `function isSameCity(a, b) {
  return a.toLowerCase() === b.toLowerCase();
}`,
    after: `function isSameCity(a, b) {
  return a.toUpperCase() === b.toUpperCase();
}`,
    verdict: 'not-equivalent',
    reason: '英語のみであれば等価ですが、Unicode（特にトルコ語の「i/İ」問題）では動作が異なります。ただし一般的なケースでは等価です。より安全なのは localeCompare を使うことです。',
    hiddenBug: 'トルコ語の i/İ 問題！トルコ語ロケールでは "i".toUpperCase() = "İ"（ドット付き大文字I）ですが、"i".toLowerCase() = "i" です。英語のみのアプリなら実用上は等価ですが、厳密には等価ではありません。localeCompare({sensitivity: "accent"}) が正解です。',
    category: 'ローカライゼーション・文字列',
    difficulty: 3,
    testCases: [
      { input: '"Tokyo", "tokyo"', expected: 'true（英語では等価）' },
      { input: '"Iistanbul", "iistanbul"（トルコ語環境）', expected: 'Before: true / After: false（差異！）' },
    ]
  },
  {
    id: 'async-parallel',
    title: '並列処理への変換',
    description: '逐次的なawaitを並列Promise.allに変換した。同値か？',
    before: `async function loadData() {
  const user = await fetchUser();
  const posts = await fetchPosts();
  return { user, posts };
}`,
    after: `async function loadData() {
  const [user, posts] = await Promise.all([
    fetchUser(),
    fetchPosts()
  ]);
  return { user, posts };
}`,
    verdict: 'not-equivalent',
    reason: 'After はパフォーマンスが向上しますが、動作が異なる場合があります。Before では fetchUser() が失敗した場合 fetchPosts() は実行されません。After では両者が並列実行されるため、どちらかが失敗しても両方のリクエストが送信されます。また、fetchPosts() が fetchUser() の結果に依存する場合は After は正しく動作しません。',
    hiddenBug: '並列化による副作用の変化！Before では fetchUser() 失敗時に fetchPosts() は呼ばれません。After では両方並列実行されます。「不要なリクエストを送信しない」という要件があれば非等価です。パフォーマンス最適化だが挙動の変化を伴います。',
    category: '非同期処理・並列化',
    difficulty: 2,
    testCases: [
      { input: '両方成功', expected: '結果は同じ（順序は保証）' },
      { input: 'fetchUser() 失敗', expected: 'Before: fetchPosts() 未実行 / After: 両方実行される' },
    ]
  },
  {
    id: 'set-includes',
    title: 'includes から Set.has へのリファクタリング',
    description: '配列の includes を Set.has に変換した（パフォーマンス改善）。同値か？',
    before: `function isAllowed(role, allowedRoles) {
  return allowedRoles.includes(role);
}`,
    after: `function isAllowed(role, allowedSet) {
  return allowedSet.has(role);
}`,
    verdict: 'not-equivalent',
    reason: 'Before は Array を受け取り、After は Set を受け取ります。インターフェイスが変わっているため、呼び出し元のコードを変更しなければなりません。関数シグネチャが変わるためドロップイン置換ではありません。',
    hiddenBug: '引数の型が変わっています！Before は allowedRoles: Array を受け取りますが、After は allowedSet: Set を受け取ります。この関数単体を変えるだけではなく、呼び出し元で配列を Set に変換する必要があります。インターフェイスの変更を伴うリファクタリングです。',
    category: 'データ構造・インターフェイス',
    difficulty: 2,
    testCases: [
      { input: '"admin", ["admin", "user"]', expected: 'Before: true / After: エラー（Arrayに.hasはない）' },
      { input: '"admin", new Set(["admin", "user"])', expected: 'After: true / Before: エラー（Setに.includesはない）' },
    ]
  },
  {
    id: 'ternary-assignment',
    title: '三項演算子への変換',
    description: 'if/else の代入を三項演算子に変換した。同値か？',
    before: `function classify(n) {
  let label;
  if (n > 0) {
    label = "positive";
  } else if (n < 0) {
    label = "negative";
  } else {
    label = "zero";
  }
  return label;
}`,
    after: `function classify(n) {
  return n > 0 ? "positive" : n < 0 ? "negative" : "zero";
}`,
    verdict: 'equivalent',
    reason: '両者は完全に等価です。三項演算子のネストは if/else if/else と同じロジックを表しています。n > 0 なら positive、n < 0 なら negative、それ以外（0 または NaN）なら zero を返します。',
    hiddenBug: 'バグなし：三項演算子のネストは等価な変換です。NaN の場合、Before も After も n > 0 が false、n < 0 が false なので "zero" を返します（論理的には？という議論はありますが挙動は同一）。',
    category: '条件分岐',
    difficulty: 1,
    testCases: [
      { input: '5', expected: '"positive"' },
      { input: '-3', expected: '"negative"' },
      { input: '0', expected: '"zero"' },
    ]
  },
  {
    id: 'event-listener-this',
    title: 'イベントリスナーの this バインド',
    description: 'bind(this) をアロー関数に変換した。同値か？',
    before: `class Timer {
  constructor() {
    this.count = 0;
    this.tick = this.tick.bind(this);
  }
  tick() { this.count++; }
  start() { setInterval(this.tick, 1000); }
}`,
    after: `class Timer {
  constructor() {
    this.count = 0;
  }
  tick = () => { this.count++; }
  start() { setInterval(this.tick, 1000); }
}`,
    verdict: 'equivalent',
    reason: '両者は等価です。bind(this) でバインドされたメソッドと、クラスフィールドのアロー関数は、どちらも this が正しくバインドされます。ただし、アロー関数版はプロトタイプではなくインスタンスに直接追加されるという違いがありますが、動作上は等価です。',
    hiddenBug: '動作は等価ですが、tick はプロトタイプメソッドからインスタンスプロパティに変わります。プロトタイプを書き換えて全インスタンスの tick を変更するようなコードがあれば動作が異なりますが、通常の使用では等価です。',
    category: 'クラス・this バインド',
    difficulty: 2,
    testCases: [
      { input: 'タイマー起動後 3 秒', expected: 'count === 3' },
      { input: 'コールバックとして渡す', expected: 'どちらも正しい this を保持' },
    ]
  },
  {
    id: 'generator-to-array',
    title: 'ジェネレーターから配列へのリファクタリング',
    description: 'ジェネレーター関数を配列を返す関数に変換した。同値か？',
    before: `function* range(start, end) {
  for (let i = start; i < end; i++) {
    yield i;
  }
}`,
    after: `function range(start, end) {
  const result = [];
  for (let i = start; i < end; i++) {
    result.push(i);
  }
  return result;
}`,
    verdict: 'not-equivalent',
    reason: 'Before はジェネレーターを返すため遅延評価（lazy evaluation）されます。After は配列を返すため即座に全要素を計算・メモリに格納します。range(0, 1000000) のような大きな範囲では After はメモリを大量消費します。また、for...of は両方で使えますが、next() メソッドなどジェネレーター固有の操作は After では使えません。',
    hiddenBug: '遅延評価 vs 即時評価！Before はジェネレーターなので、必要な要素だけを逐次生成します。After は全要素を一度に配列として生成・メモリに格納します。大きな range では After のメモリ消費量が問題になります。また、返り値の型（Generator vs Array）が異なります。',
    category: 'ジェネレーター・遅延評価',
    difficulty: 3,
    testCases: [
      { input: 'range(0, 3)', expected: 'Before: Generator / After: [0, 1, 2]（型が違う）' },
      { input: 'range(0, 10_000_000)', expected: 'Before: 軽量 / After: 大量メモリ消費' },
    ]
  },
];
