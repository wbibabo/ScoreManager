const tem = {
    backup: /*html*/`
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>积分备份查看</title>
<style>
  :root {
    --bg: #f6f8fb;
    --card: #ffffff;
    --text: #1f2937;
    --muted: #6b7280;
    --line: #e5e7eb;
    --accent: #2563eb;
    --pos: #16a34a;
    --neg: #dc2626;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 32px 16px;
    background: var(--bg);
    color: var(--text);
    font-family: system-ui, -apple-system, 'Microsoft YaHei', sans-serif;
  }
  .card {
    margin: 0 auto;
    background: var(--card);
    overflow: hidden;
  }
  .head {
    padding: 24px 28px;
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }
  .head h1 { margin: 0; font-size: 20px;}
  .head .time { font-size: 13px; color: var(--muted); }
  .meta { padding: 12px 28px; font-size: 13px; color: var(--muted); border-bottom: 1px solid var(--line); }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { padding: 10px 16px; text-align: left; border-bottom: 1px solid var(--line); }
  th { background: rgba(37, 99, 235, 0.05); font-weight: 600; color: var(--muted); }
  td.score { font-variant-numeric: tabular-nums; font-weight: 600; }
  td.score.pos { color: var(--pos); }
  td.score.neg { color: var(--neg); }
</style>
</head>
<body>
  <div class="card">
    <div class="head">
      <h1>星光积分管理系统 · 清空前备份</h1>
      <span class="time">{{TIME}}</span>
    </div>
    <div class="meta">共 {{COUNT}} 名学生，总积分 {{TOTAL}}</div>
    <table>
      <thead>
        <tr><th>学号</th><th>姓名</th><th>小组</th><th>积分</th></tr>
      </thead>
      <tbody>
{{ROWS}}
      </tbody>
    </table>
  </div>
</body>
</html>
`
}
export default tem
