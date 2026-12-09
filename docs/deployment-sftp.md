# SFTP frontend deployment

Configure the production environment secrets SFTP_HOST, SFTP_PORT, SFTP_USERNAME, SFTP_PASSWORD, SFTP_REMOTE_DIR and SFTP_KNOWN_HOSTS. In WinSCP or FileZilla, identify the existing site directory as seen by your SFTP account. Obtain and verify its host fingerprint through a trusted administrator or approved host key before entering known_hosts. For example, collect the advertised key with PowerShell: `ssh-keyscan -p 22 sftp.example.com`, then compare its fingerprint with the trusted value before saving it.

Set DEPLOY_BASE_PATH as a repository Actions variable for a subpath such as /my-app/. The default is /. Set the router basename and auth callback as required by your app. Verify SPA fallback by reloading a nested route. Host any API separately over HTTPS and set the public repository Actions variable VITE_API_ORIGIN. Clerk projects require VITE_CLERK_PUBLISHABLE_KEY as a public repository Actions variable.

Push to main or run the workflow manually from main. Deploy writes assets before HTML and keeps old files. A failed transfer may leave partial output. Review Actions logs, rerun the latest main commit after correcting the error and reload the site to verify the result.
