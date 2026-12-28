# Post-merge routine

Run this when the user says a PR is merged. Goal: finished work never looks like it is still waiting, and the checkout is ready for the next task.

The user has given standing permission for the label and git changes below, so run them without asking. Anything beyond them needs its own request.

1. **Confirm the merge**: `gh pr view <number> --json state,headRefName,headRefOid,closingIssuesReferences`. Continue only if `state` is `MERGED`.
2. **Check that nothing would be left behind**: the working tree is clean, and the local branch `headRefName`, if it exists, has no commits beyond `headRefOid`.
3. **Clear the workflow labels** on every issue in `closingIssuesReferences`: remove `needs-triage`, `needs-info`, `ready-for-agent` and `ready-for-human`. Keep all other labels, including `wontfix`. Add none: closed already means done.
4. **Update the checkout**: `git fetch --prune`, `git switch main`, `git merge --ff-only origin/main`.
5. **Delete the local branch** with `git branch -d`. After a squash or rebase merge `-d` refuses; use `-D` then, since step 2 showed the PR holds every commit.
6. **Report** the labels removed, the commit `main` is on and the branch deleted.

If a check or command fails (other than the `-d` case above), stop there and tell the user what is in the way. Leave stashing, resetting and forcing to them.
