import * as v from 'valibot';

const envSchema = v.object({
  API_BASE_URL: v.pipe(
    v.string(),
    v.trim(),
    v.url(),
    v.transform((url) => url.replace(/\/+$/, '')),
  ),
});

export default v.parse(envSchema, process.env);
