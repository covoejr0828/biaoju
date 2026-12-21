# -*- coding: utf-8 -*-
"""阶段 2 · 2.3 规则 DSL 单测（纯 Python，直接运行：python tests/test_rule_dsl.py）"""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'algorithms', 'rules'))
from dsl import evaluate, validate  # noqa: E402

passn = 0

def check(name, cond):
    global passn
    print(('PASS ' if cond else 'FAIL ') + name)
    passn += 1 if cond else 0

ctx = dict(certs=['建筑工程施工总承包一级'],
           metrics={'同类业绩': 3, '营业收入': 800},
           window_months={'同类业绩': 36}, facts={'在境内注册': True})

rule = {'op': 'AND', 'children': [
    {'op': 'HAS_CERT', 'value': '建筑工程施工总承包一级'},
    {'op': 'COUNT_GE', 'metric': '同类业绩', 'threshold': 2, 'window_months': 36}]}
check('AND + HAS_CERT + COUNT_GE 通过', evaluate(rule, ctx) is True)
check('AND 缺证书不通过', evaluate(rule, dict(ctx, certs=[])) is False)
check('阈值未达不通过', evaluate(rule, dict(ctx, metrics={'同类业绩': 1, '营业收入': 800})) is False)
check('时间窗不足不通过', evaluate(rule, dict(ctx, window_months={'同类业绩': 12})) is False)

or_rule = {'op': 'OR', 'children': [{'op': 'HAS_CERT', 'value': 'A'}, {'op': 'HAS_CERT', 'value': 'B'}]}
check('OR：命中 B 通过', evaluate(or_rule, {'certs': ['B']}) is True)
check('OR：都无则不过', evaluate(or_rule, {'certs': ['C']}) is False)
check('NOT 取反', evaluate({'op': 'NOT', 'child': {'op': 'HAS_CERT', 'value': 'A'}}, {'certs': []}) is True)
check('AMOUNT_GE 通过', evaluate({'op': 'AMOUNT_GE', 'metric': '营业收入', 'threshold': 500}, ctx) is True)
check('AMOUNT_GE 未达', evaluate({'op': 'AMOUNT_GE', 'metric': '营业收入', 'threshold': 1000}, ctx) is False)
check('缺失指标按不满足', evaluate({'op': 'COUNT_GE', 'metric': '不存在', 'threshold': 1}, ctx) is False)
check('FACT 判断', evaluate({'op': 'FACT', 'key': '在境内注册'}, ctx) is True)
check('结构校验通过', validate(rule) == [])
check('结构校验能发现未知 op', validate({'op': 'WAT'}) != [])
check('结构校验发现空 children', validate({'op': 'AND', 'children': []}) != [])

total = 14
print('%d/%d 通过' % (passn, total))
sys.exit(0 if passn == total else 1)
