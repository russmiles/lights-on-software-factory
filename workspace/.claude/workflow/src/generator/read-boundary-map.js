import { existsSync, readFileSync } from 'node:fs';

import Ajv2020 from 'ajv/dist/2020.js';
import { parse } from 'yaml';

const SCHEMA = JSON.parse(readFileSync(new URL('../../decision4/boundary-map.schema.json', import.meta.url), 'utf8')),
	validate = new Ajv2020({ allErrors: true, strict: false }).compile(SCHEMA),
	messageOf = (thrown) => thrown instanceof Error ? thrown.message : String(thrown),
	parsedOf = ({ path, text }) => {
		try {
			return parse(text);
		} catch (thrown) {
			throw new Error(`${path} is not YAML: ${messageOf(thrown)}`, { cause: thrown });
		}
	},
	errorLineOf = ({ instancePath, message }) => `${instancePath === '' ? 'the map' : instancePath} ${message ?? ''}`.trim();

/**
 * The entries of one Decision4 boundary map, read from its YAML text and
 * validated against the vendored schema of Decision4 1.0.1
 * (`decision4/boundary-map.schema.json`).
 *
 * Each entry answers its place in the file, counted from 1, beside what the
 * file states, so a fault can name the entry a person repairs. A text that is
 * not YAML, or that the schema refuses, throws an error that names the path
 * and every fault the schema found; the factory never runs on a map it could
 * only partly read.
 */
export const readBoundaryMap = ({ path, text }) => {
	const parsed = parsedOf({ path, text });

	if (!validate(parsed)) {
		throw new Error(`${path} does not follow the Decision4 boundary-map schema: ${(validate.errors ?? []).map(errorLineOf).join('; ')}`);
	}
	return { path, entries: parsed.entries.map((entry, index) => ({ ...entry, at: index + 1 })) };
};

/**
 * Where a project keeps its boundary map: `boundary-map.yaml` at the project
 * root, which is where every entry runs.
 */
export const boundaryMapPath = 'boundary-map.yaml';

/**
 * The boundary map at one path, or `null` where no file is there: the map is
 * optional, and a project without one enforces no floor.
 */
export const boundaryMapAt = (path) =>
	existsSync(path) ? readBoundaryMap({ path, text: readFileSync(path, 'utf8') }) : null;
