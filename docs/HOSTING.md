# Putting it online

`dist/` is a plain static site, and any web server can deliver it. It must be served over `https`, because browsers offer WebGPU only there. If it does not live at the root of a domain, build it with its folder:

```sh
npm run build -- --base /silk-road/
```

## GitHub Pages

The workflow `pages.yml` does nothing until it is turned on:

1. Settings, Pages, Source: choose **GitHub Actions**.
2. Settings, Secrets and variables, Actions, tab **Variables**: add `PAGES_ENABLED` with the value `true`.
3. Actions, **Publish to GitHub Pages**, **Run workflow** on `main`.

Every later version is published in the same way, by hand. Remove the variable to turn publishing off again. GitHub has a [soft limit of 100 GB of traffic a month](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) for a site, and one place is a download of 20 to 35 MB, so a well visited copy needs another host.

## Reviews by Claude

`claude-code-review.yml` reviews pull requests, and `claude.yml` answers when somebody with write access writes `@claude` in an issue or a pull request. Both stay silent until the owner sets them up:

1. Install the [Claude GitHub App](https://github.com/apps/claude) for this repository.
2. Create an API key in the [Claude Console](https://platform.claude.com).
3. Settings, Secrets and variables, Actions, tab **Secrets**: add it as `ANTHROPIC_API_KEY`.

Runs are billed to that key. With a Claude subscription, run `claude setup-token` instead, save the token as `CLAUDE_CODE_OAUTH_TOKEN`, and in both files replace `ANTHROPIC_API_KEY` by that name and the input `anthropic_api_key` by `claude_code_oauth_token`. Pull requests from forks get no secrets and are not reviewed by Claude. The [official guide](https://code.claude.com/docs/en/github-actions) has the details.
