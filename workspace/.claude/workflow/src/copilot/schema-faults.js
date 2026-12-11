const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
	typeFaultOf = ({ schema, value, at }) => {
		const fits = {
			object: isRecord(value),
			array: Array.isArray(value),
			string: typeof value === 'string',
			boolean: typeof value === 'boolean',
			number: typeof value === 'number',
			integer: Number.isInteger(value)
		};

		return schema.type === undefined || fits[schema.type] === true ? [] : [`${at} is not of type ${schema.type}`];
	},
	enumFaultOf = ({ schema, value, at }) => schema.enum === undefined || schema.enum.includes(value)
		? []
		: [`${at} is ${JSON.stringify(value)}, and it must be one of ${schema.enum.map((one) => JSON.stringify(one)).join(', ')}`];

/**
 * Each way one value breaks one JSON Schema, one line each, and an empty list
 * where it follows it.
 *
 * The schemas a generated workflow script asks for use `type`, `required`,
 * `properties`, `items` and `enum`, and nothing else, so this reads those
 * keywords alone. A key the schema does not name is allowed, as it is under the
 * Workflow tool. `at` names the value in each line: `answer`, then
 * `answer.claims[0].step` and so on.
 */
export const schemaFaults = ({ schema, value, at = 'answer' }) => {
	const own = [...typeFaultOf({ schema, value, at }), ...enumFaultOf({ schema, value, at })];

	if (own.length > 0) {
		return own;
	}
	if (isRecord(value)) {
		return [
			...(schema.required ?? []).filter((name) => !(name in value)).map((name) => `${at} states no "${name}"`),
			...Object.entries(schema.properties ?? {})
				.filter(([name]) => name in value)
				.flatMap(([name, inner]) => schemaFaults({ schema: inner, value: value[name], at: `${at}.${name}` }))
		];
	}
	if (Array.isArray(value) && schema.items !== undefined) {
		return value.flatMap((one, index) => schemaFaults({ schema: schema.items, value: one, at: `${at}[${index}]` }));
	}
	return [];
};
