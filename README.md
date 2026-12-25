# Google Docs Web App

A standalone Google Apps Script web app that publishes approved Google Docs as responsive websites. Each Docs tab has its own URL. The web app reads the current document on each page request.

## Set up the pilot

1. Create a standalone project at [script.google.com](https://script.google.com/) using the Google account intended to deploy the app. Add `WebApp.gs`, `Document.gs`, and `Presentation.gs` as script files and `Index.html` as an HTML file. In **Project Settings**, enable **Show “appsscript.json” manifest file in editor**, then copy in the included manifest. For a standard Google Cloud project, also enable the Google Docs API in that Cloud project.
2. Under **Project Settings → Script properties**, add `PUBLISHED_DOC_IDS`. Set it to a comma-separated or whitespace-separated list of approved Google Doc IDs. Copy the source ID from the Google Docs URL between `/d/` and `/edit`. The deploying account must be able to read each source. The pilot source is expected to use **Anyone with the link → Viewer** in Google Drive.
3. Choose **Deploy → New deployment → Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone** if your organization offers that setting. Authorize the displayed Docs read and external request scopes. Share the resulting URL using `/exec?src=DOC_ID`. Open it in a signed-out browser to confirm anonymous access.
4. Follow a tab link and reload it directly. Try an ID outside the approved list and verify that the app displays **Page unavailable**. When an editor updates a document, reload the web page to see the change.

The URL’s optional `tab` parameter holds a Google Docs tab ID. Without it, the first tab opens. The app also generates `section` links for cross-tab heading references.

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

Approval publishes all readable tabs in the source to the web app’s audience. Anyone who has the web app link can view an approved source in an anonymous deployment. For restricted Drive sources, grant the deployer read access and approve publication separately.

Use Docs heading styles for navigation, native lists for list structure, table header rows for column labels, and descriptive alternate text for images. Wide tables scroll within the page. The renderer retains inline and positioned raster images when Google makes the image bytes available and the image fits the app’s limits. Positioned images appear with their anchoring paragraph. The site uses its own layout and typography. Docs pagination, drawings, and comments are outside the pilot.

## Verify locally

Run `node --test test/pilot.test.cjs` from this folder. The tests exercise the Apps Script entry point with local stand-ins for Google services. Deployment and the signed-out smoke test require Google Apps Script authorization.
