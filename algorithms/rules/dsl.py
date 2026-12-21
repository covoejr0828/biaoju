# -*- coding: utf-8 -*-
"""
阶段 2 · 2.3 可执行规则 DSL 与解释器 evaluate()

节点格式：
  {"op":"AND","children":[...]}
  {"op":"OR","children":[...]}
  {"op":"NOT","child":{...}}
  {"op":"HAS_CERT","value":"建筑工程施工总承包"}                       → 具备证书
  {"op":"COUNT_GE","metric":"同类业绩","threshold":2,"window_months":36} → 近 N 个月业绩数 ≥ 阈值
  {"op":"AMOUNT_GE","metric":"营业收入","threshold":500}                 → 指标 ≥ 阈值（万元）
  {"op":"NUM_GE","metric":"...","threshold":n}
  {"op":"FACT","key":"...","value":true}                                 → 布尔事实

上下文 ctx：
  {"certs":["..."], "metrics":{"同类业绩":2,"营业收入":800},
   "window_months":{"同类业绩":36}, "facts":{"在境内注册":true}}
"""
OPS = ('AND', 'OR', 'NOT', 'HAS_CERT', 'COUNT_GE', 'AMOUNT_GE', 'NUM_GE', 'FACT')


def evaluate(node, ctx):
    if not isinstance(node, dict) or 'op' not in node:
        raise ValueError('非法规则节点: %r' % (node,))
    op = node['op']
    if op == 'AND':
        return all(evaluate(c, ctx) for c in node.get('children', []))
    if op == 'OR':
        return any(evaluate(c, ctx) for c in node.get('children', []))
    if op == 'NOT':
        return not evaluate(node.get('child', {}), ctx)
    if op == 'HAS_CERT':
        return node.get('value') in (ctx.get('certs') or [])
    if op in ('COUNT_GE', 'AMOUNT_GE', 'NUM_GE'):
        m = node.get('metric')
        v = (ctx.get('metrics') or {}).get(m)
        if v is None:
            return False
        if node.get('window_months'):
            have = (ctx.get('window_months') or {}).get(m, 0)
            if have < node['window_months']:
                return False
        return float(v) >= float(node.get('threshold', 0))
    if op == 'FACT':
        return bool((ctx.get('facts') or {}).get(node.get('key'))) == bool(node.get('value', True))
    raise ValueError('未知操作符: ' + str(op))


def validate(node):
    """结构校验：返回错误列表（空列表=合法）。"""
    errs = []
    if not isinstance(node, dict) or 'op' not in node:
        return ['节点缺少 op']
    op = node.get('op')
    if op not in OPS:
        return ['未知操作符: %r' % op]
    if op in ('AND', 'OR'):
        if not node.get('children'):
            errs.append(op + ' 需要 children')
        for c in node.get('children', []):
            errs += validate(c)
    elif op == 'NOT':
        errs += validate(node.get('child', {}))
    elif op == 'HAS_CERT':
        if not node.get('value'):
            errs.append('HAS_CERT 需要 value')
    elif op in ('COUNT_GE', 'AMOUNT_GE', 'NUM_GE'):
        if not node.get('metric'):
            errs.append(op + ' 需要 metric')
        if node.get('threshold') is None:
            errs.append(op + ' 需要 threshold')
        if node.get('window_months') is not None and not (0 < node['window_months'] <= 120):
            errs.append('window_months 应在 1..120')
    elif op == 'FACT':
        if not node.get('key'):
            errs.append('FACT 需要 key')
    return errs
