# Recruiter page review

Run from the repository root on Node 24. Keep one draft per agency outside the checkout. Use only owner-cleared public text. Never supply a contact list, private identifiers, notes, pay, credentials or correspondence.

1. Run `node scripts/recruiters/registry.mjs reserve "$draft"` once with a new absolute file path. Keep that file and the random code for later revisions. This command refuses to overwrite it.
2. Fill in the agency, headline and introduction. Order the supplied skill and case-study keys by relevance. Optional sections take a heading and text. Run `node scripts/recruiters/registry.mjs preview "$draft"` for the public projection, digest and link pair. A preview URL is unverified.
3. After editorial approval, run `node scripts/recruiters/registry.mjs stage "$draft" "$reviewedHash"` with the exact reviewed digest. The digest checks copy integrity. Human review authorizes publication. Staging updates only the local public registry. For changes increment the revision by one and repeat review.
4. Run `npm run build` and inspect the prerendered page. Check both links signed out with INTERNAL enabled before first load. Compare the headline, proof order and contact action, then verify the generic page and an unknown code. Review the registry diff before a PR. Only the matching public copy is prerendered and transferred to its page. Opaque paths do not provide access control.
5. After separate release approval and deployment, repeat signed-out checks on the exact live links. Keep the revision, digest, links and verification receipt outside the repository. Never distribute guessed or unverified URLs.
