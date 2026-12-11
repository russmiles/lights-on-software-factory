#!/usr/bin/env node
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2),
	valueOf = (flag) => args[args.indexOf(flag) + 1] ?? '',
	prompt = valueOf('-p'),
	agentType = valueOf('--agent'),
	resumed = args.includes('--resume'),
	schemaText = prompt.split('It follows this JSON Schema:\n\n')[1] ?? '{}',
	schema = JSON.parse(schemaText),
	stepOf = () => resumed && existsSync(process.env.FAKE_BROKEN_MARK)
		? readFileSync(process.env.FAKE_BROKEN_MARK, 'utf8')
		: /Source:\s*(\d+(?:\.\d+)*)\s+of\s/u.exec(prompt)?.[1] ?? '',
	breakOnce = process.env.FAKE_BREAK_FIRST_WORKER === '1' && agentType === 'workflow-worker' && !resumed && !existsSync(process.env.FAKE_BROKEN_MARK),
	answerOf = () => {
		if (agentType === 'workflow-worker') {
			return { kind: 'step', step: stepOf(), status: 'done', summary: `the fake did step ${stepOf()}`, filesWritten: [] };
		}
		if (agentType === 'workflow-check') {
			return { claims: (schema.properties?.claims?.items?.properties?.step?.enum ?? []).map((step) => ({ step, claim: `step ${step} is done`, answer: 'held', evidence: 'the fake read it' })), planFaults: [] };
		}
		return {
			kind: schema.properties?.kind?.enum?.[0] ?? 'gate',
			group: schema.properties?.group?.enum?.[0] ?? '',
			green: true,
			needsRework: [],
			blocked: 'none',
			summary: 'the fake tree is green',
			statusAnswer: 'Tests: 1 passed, 1 total'
		};
	},
	at = () => new Date().toISOString(),
	emit = (event) => process.stdout.write(`${JSON.stringify(event)}\n`);

if (breakOnce) {
	writeFileSync(process.env.FAKE_BROKEN_MARK, stepOf());
}
appendFileSync(process.env.FAKE_LOG, `${JSON.stringify({ agentType, role: process.env.FACTORY_ROLE, token: process.env.COPILOT_GITHUB_TOKEN ?? '', resumed, secrets: args.slice(args.indexOf('--secret-env-vars') + 1) })}\n`);
writeFileSync(valueOf('--usage-output-file'), JSON.stringify({ tokenDetails: { cache_read: { tokenCount: 100 } } }));
emit({ type: 'user.message', timestamp: at(), data: { content: prompt } });
emit({ type: 'assistant.message', timestamp: at(), data: { messageId: 'm1', requestId: 'r1', content: '', outputTokens: 5, toolRequests: [{ toolCallId: 't1', name: 'bash', arguments: { command: 'git status' } }] } });
emit({ type: 'tool.execution_complete', timestamp: at(), data: { toolCallId: 't1', success: true } });
emit({ type: 'assistant.message', timestamp: at(), data: { messageId: 'm2', requestId: 'r2', content: breakOnce ? 'I did it.' : JSON.stringify(answerOf()), outputTokens: 7 } });
emit({ type: 'result', timestamp: at(), sessionId: 'fake-session', exitCode: 0 });
