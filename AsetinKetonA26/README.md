# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

## Supabase setup

1. Copy `.env.example` to `.env` in this project folder.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env` using your Supabase project URL and publishable key.
3. Run these files in the SQL Editor, **in this order**:
   1. `supabase/schema.sql` (do not paste any Markdown around it)
   2. `supabase/migrations/20261129120000_map_locations.sql`
   3. `supabase/migrations/20261129130000_post_locations.sql`
   4. `supabase/migrations/20261129140000_public_page_search.sql`
   5. `supabase/migrations/20261129150000_grants_and_profiles_policy.sql` (fixes `permission denied for table profiles`)
   6. `supabase/backfill-profiles.sql` (required if users were created before `schema.sql`)
4. Create your users **after** `schema.sql`, or run `backfill-profiles.sql`, so every account gets a `public.profiles` row.
5. For local testing, disable **Confirm email** in Supabase Auth.
6. Restart Expo with `npx expo start -c` so it loads the environment variables.

Use the client in app code with `getSupabaseClient` from `@/lib/supabase`. For example:

```ts
import { getSupabaseClient } from '@/lib/supabase';

const { data, error } = await getSupabaseClient()
  .from('profiles')
  .select('*');
```

The `profiles` table is protected by row-level security and requires a signed-in user to read or change their own profile. Never put a Supabase secret or `service_role` key in the app; use only the publishable key.

The home screen can check the connection and create, read, update, and delete a test record without signing in. The CRUD calls are in `@/lib/supabase-crud-test` and use the temporary `supabase_connection_tests` table. Anonymous access is enabled only for this table; anyone with the project URL and publishable key can modify its test rows. Do not store real data there, and remove or secure this policy before production. The `profiles` table remains protected by row-level security.

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
