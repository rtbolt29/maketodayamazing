# Poem of the Day — Deployment Guide

This gives you a website that generates a new poem every day, **and**
automatically posts it to your Facebook Page with no manual step.

## What's in this folder
- `index.html` — the page visitors see and click the button on
- `api/generate-poem.js` — lets the website itself generate a poem on
  demand (used by the button on the page)
- `api/poem-image.js` — turns today's poem into a real image (PNG) that
  Facebook can post
- `api/cron-daily-post.js` — writes a new poem and posts it to your
  Facebook Page, meant to be triggered by an external scheduler
- `package.json` — the two small libraries this needs

---

## Part 1: The basics (same as before)

1. Get an Anthropic API key at https://console.anthropic.com
2. Create a free Vercel account at https://vercel.com
3. Upload this folder to a GitHub repo, then import it into Vercel
   ("Add New Project" → "Import Git Repository")

## Part 2: Add persistent storage (new requirement)

The daily cron job runs on its own, with no browser involved, so it
needs somewhere server-side to remember past poems. Vercel KV
(a small free database) handles this.

1. In your Vercel project, go to the **Storage** tab
2. Click **Create Database** → choose **KV**
3. Follow the prompts to connect it to your project — Vercel will
   automatically add the required environment variables for you

## Part 3: Set up the Facebook side

1. **Create a Facebook Page** if you don't already have one for this
   (Facebook → Pages → Create New Page). Posting only works to Pages,
   not personal profiles.

2. **Create a Meta developer app**
   - Go to https://developers.facebook.com/apps and create a new app
     (type: "Business")
   - Add the **Pages API** product to it

3. **Get a Page Access Token that doesn't expire quickly**
   This is the fiddliest part. Short version:
   - In the Graph API Explorer (https://developers.facebook.com/tools/explorer),
     select your app, and generate a **User Access Token** with the
     `pages_show_list`, `pages_manage_posts`, and `pages_read_engagement`
     permissions
   - Exchange it for a **long-lived User Token** (Meta's Access Token
     Debugger has an "Extend Access Token" option, or use the
     `/oauth/access_token` endpoint with `grant_type=fb_exchange_token`)
   - Use that long-lived user token to fetch your **Page Access Token**
     via `GET /me/accounts` — Page tokens generated this way typically
     don't expire as long as the underlying user token stays valid
   - Meta's exact flow shifts over time, so if a step looks different,
     search "Facebook long lived page access token" for the current docs

4. **Find your Page ID** — visible in your Page's "About" section or via
   the Graph API Explorer

5. **Add these as environment variables in Vercel** (Settings →
   Environment Variables):
   - `FB_PAGE_ID` — your Page's numeric ID
   - `FB_PAGE_ACCESS_TOKEN` — the token from step 3
   - `CRON_SECRET` — make up any random string; this stops strangers
     from triggering your posting endpoint manually

6. Redeploy so the new environment variables take effect

## Part 4: Set up the schedule (3 posts a day, free)

Vercel's free plan only allows cron jobs to run once a day, so for three
posts a day we'll use a free external scheduler instead:
**cron-job.org**. It just sends a web request to your posting endpoint
at whatever times you pick — same effect, no cost, and it even lets you
pick real time zones instead of UTC-only.

1. Go to https://cron-job.org and create a free account
2. Click **Create Cronjob**, and set it up like this:
   - **URL**: `https://your-site.vercel.app/api/cron-daily-post`
   - **Request method**: POST
   - **Schedule**: pick your first time of day (e.g. 8:00 AM), in your
     actual time zone (cron-job.org handles the conversion for you)
   - Under **Advanced** → **Headers**, add:
     - Name: `Authorization`
     - Value: `Bearer YOUR_CRON_SECRET` (the same value you set as
       `CRON_SECRET` in Vercel's environment variables)
3. Save it, then repeat steps 2–3 two more times for your other two
   posting times (e.g. 1:00 PM and 6:00 PM) — each is a separate
   cronjob entry pointing at the same URL

That's it — three independent jobs, each hitting the same endpoint,
each producing a fresh poem since `cron-daily-post.js` always writes a
new one when triggered.

You can watch each run succeed or fail right in cron-job.org's
dashboard, which also emails you if one ever fails — a nice bonus over
Vercel's own cron logs.

## Part 5: Test it

You can trigger the daily post manually to make sure everything's wired
correctly, before waiting for the scheduled time:

```
curl -X POST https://your-site.vercel.app/api/cron-daily-post \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

Check your Facebook Page — the poem image and caption should appear
within a few seconds. If something's wrong, the response will include
an error message pointing at whether it was the Anthropic call, the
storage, or the Facebook post that failed.

## Ongoing costs
- Anthropic: a poem a day is a tiny fraction of a cent
- Vercel: free tier covers this comfortably
- Facebook: no cost to post

## If something breaks
- **"Facebook post failed"** → almost always an expired or
  wrong-permission token; regenerate it via Part 3, step 3
- **404 on the image** → the cron job hasn't run yet today, or KV isn't
  connected — check the Storage tab shows it as linked to this project
- **Poem repeats** → check that `poem:history` is actually growing in
  KV (visible in the Storage tab's data browser)
