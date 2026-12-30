# Google Docs Web App

A standalone Google Apps Script web app that publishes approved Google Docs as responsive websites. Each content tab has its own URL. The web app shares a short-lived document cache across page requests.

## Set up the pilot

1. Create a standalone project at [script.google.com](https://script.google.com/) using the Google account intended to deploy the app. Add `WebApp.gs`, `Document.gs`, `Settings.gs`, and `Presentation.gs` as script files and `Index.html` as an HTML file. In **Project Settings**, enable **Show “appsscript.json” manifest file in editor**, then copy in the included manifest. For a standard Google Cloud project, also enable the Google Docs API in that Cloud project.
2. Under **Project Settings → Script properties**, add `PUBLISHED_DOC_IDS`. Set it to a comma-separated or whitespace-separated list of approved Google Doc IDs. Copy the source ID from the Google Docs URL between `/d/` and `/edit`. The deploying account must be able to read each source. The pilot source is expected to use **Anyone with the link → Viewer** in Google Drive.
3. Choose **Deploy → New deployment → Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone** if your organization offers that setting. Authorize the displayed Docs read and external request scopes. Share the resulting URL using `/exec?src=DOC_ID`. Open it in a signed-out browser to confirm anonymous access.
4. Follow a tab link and reload it directly. Try an ID outside the approved list and verify that the app displays **Page unavailable**. When an editor updates a document, reload the web page after the cache expires to see the change.

The URL’s optional `tab` parameter holds a Google Docs tab ID. Without it, the first content tab opens. The app also generates `section` links for cross-tab heading references.

## Customize a site in Google Docs

Add one top-level tab named **Site settings**. Changes appear on refresh after the document cache expires. The app omits the tab and its nested tabs from the website and uses the first matching tab if there are duplicates. The tab follows the source Doc’s Google Drive permissions, so keep credentials and other private configuration elsewhere.

Create any of these sections using the **Heading 1** style. Leave out sections you do not need.

### Design

Insert a two-column table with one setting per row. The **Setting** and **Value** labels can be included as a header row. Omitted or invalid values use the existing design.

| Setting | Example value | Where it applies |
| --- | --- | --- |
| Site title | Volunteer Guide | App bar and browser title |
| Header color | `#11253D` | App bar background |
| Page background | `#F0F2F5` | Canvas behind the panels |
| Panel color | `#FFFFFF` | Content and navigation panels |
| Text color | `#172536` | Main body text |
| Accent color | `#143863` | Content links and primary action |
| Font | `system` | Use `system`, `serif` or `monospace` |

Enter colors as six-digit hex values. The app chooses black or white text for the app bar and solid primary button. Check body text and link contrast against the colors you choose.

### External links

Insert a three-column table in the order **Label**, **URL**, **Placement**. Use `above` or `below` for placement. A blank placement puts the link below the page navigation. The URL cell accepts a pasted URL or a Docs hyperlink using HTTPS, HTTP, mailto, or tel.

| Label | URL | Placement |
| --- | --- | --- |
| Event website | `https://example.org/event` | above |
| Email the coordinator | `mailto:coordinator@example.org` | below |

Links retain their table order within each placement. They appear inside the **Pages** menu on phones.

### Custom header and Custom footer

Create separate **Heading 1** sections named **Custom header** and **Custom footer**. Put ordinary Docs content under either heading. It appears above or below every published page’s content. Use **Heading 2** or smaller for headings inside the shared content so **Heading 1** can mark the next settings section. The app renders rich text, links, lists, tables, and supported images.

## Release with GitHub Actions

The [Deploy Google Docs Web App](.github/workflows/deploy.yml) workflow runs only when manually dispatched from `main`. It runs the renderer tests, creates an immutable Apps Script version, and updates the existing deployment so its `/exec` URL stays the same.

1. Complete the pilot setup once to create the Apps Script project and its first versioned web app deployment. Record the **Script ID** from **Project Settings** and the **Deployment ID** from **Deploy → Manage deployments**.
2. [Enable the Apps Script API for the deploying account](https://script.google.com/home/usersettings). In a trusted local terminal, use [clasp](https://developers.google.com/apps-script/guides/clasp) to authorize that same Google account. Save the authorization to a dedicated file outside this repository.

   ```bash
   clasp --auth /secure/path/docs-web-app-clasp.json login
   ```

3. In GitHub, open **Settings → Environments → docs-web-app**. Allow deployments from the `main` branch and add these environment secrets.

   | Secret | Value |
   | --- | --- |
   | `CLASP_CREDENTIALS` | Complete JSON authorization file from the previous step |
   | `DOCS_WEB_APP_SCRIPT_ID` | Apps Script project’s Script ID |
   | `DOCS_WEB_APP_DEPLOYMENT_ID` | Existing versioned web app’s Deployment ID |

4. Open **Actions → Deploy Google Docs Web App → Run workflow**, select `main`, and verify the release summary. Smoke test the existing `/exec?src=DOC_ID` URL while signed out.

To roll back, edit the existing deployment in **Deploy → Manage deployments** and select the previous version listed in the workflow summary. Keep document approval in the project’s Script Properties.

## Manage sources

Document editors maintain the website content in Google Docs. The Apps Script project administrator approves or removes sources by updating `PUBLISHED_DOC_IDS`. Add or remove IDs without redeploying. An unset property approves zero documents. The app validates and approves the requested ID before calling the Docs API.

Approval publishes all readable content tabs in the source and any shared header or footer to the web app’s audience. Anyone who has the web app link can view an approved source in an anonymous deployment. For restricted Drive sources, grant the deployer read access and approve publication separately.

Use Docs heading styles for navigation, native lists for list structure, table header rows for column labels, and descriptive alternate text for images. Wide tables scroll within the page. The renderer retains inline and positioned raster images when Google makes the image bytes available and the image fits the app’s limits. Positioned images appear with their anchoring paragraph. The site uses its own layout and typography. Docs pagination, drawings, and comments are outside the pilot.

## Configure the document cache

In **Project Settings → Script properties**, set `DOC_CACHE_TTL_SECONDS` to a whole number from `0` to `600`. Set it to `0` for immediate edits or troubleshooting. An unset or invalid value uses the recommended default of `60` seconds. Use `300` or `600` when the site can tolerate five or ten minutes of stale content. Changing the property takes effect without a redeployment.

All tab views and visitors for the same approved source share a cached Docs API response. Content and settings edits appear after the cache expires. The publishing allowlist is checked on every request, including cache hits. Remove a document from `PUBLISHED_DOC_IDS` to stop serving it immediately. Changing only its Drive permissions can take until the cache expires to affect the rendered content.

Apps Script may evict cached entries early. Documents that exceed the cache entry size limit are read live. Image downloads are separate from the cached Docs API response.

## Verify locally

Run `node --test test/pilot.test.cjs` from this folder. The tests exercise the Apps Script entry point with local stand-ins for Google services. Deployment and the signed-out smoke test require Google Apps Script authorization.
