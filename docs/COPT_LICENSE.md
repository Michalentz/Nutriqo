# Get your own COPT licence

Nutriqo's main solver is COPT, commercial software from Cardinal Operations (杉数科技). **This repository contains no licence, and you should not use anyone else's.** Each licence is tied to the registration details of the person who applied.

You can skip this page if you only want to try [the browser version](../website/Nutriqo_v5_0_Standalone.html), which does not use COPT.

## 1. Apply

Fill in the form at **<https://www.shanshu.ai/copt>**. At the time of writing (December 2026) it offers:

| User type | Cost | Length |
|---|---|---|
| Academic (needs a valid academic email) | Free | 365 days |
| Commercial | Free trial | Up to 180 days |

Approval is stated to take up to two working days. The reply comes by email with a download link, your licence key and, for personal licences, two files: `license.dat` and `license.key`.

### If you only received a key

Generate the two files with `copt_licgen`. It comes with the full COPT download, **not** with `pip install coptpy`. You need an internet connection.

```
copt_licgen -key YOUR_OWN_KEY
```

The files are saved in the folder where you ran the command.

## 2. Install the two files

Create a folder named `copt` (lowercase) in your home directory and put both files in it.

| System | Folder |
|---|---|
| Windows | `C:\Users\<your name>\copt` |
| macOS / Linux | `~/copt` |

To keep them elsewhere, set the environment variable `COPT_LICENSE_DIR` to that folder. If both places contain a licence, COPT uses the one in your home directory.

**Keep the files outside this repository.**

## 3. Check the version

The licence must match COPT's major version. A version 8 licence does not work with COPT 9, and `pip` installs the newest version by default. If yours is for version 8:

```
python -m pip install "coptpy>=8,<9"
```

## 4. Check that it works

```
python -c "import coptpy; coptpy.Envr(); print('COPT is ready')"
```

Then start Nutriqo and build a basket. The result should name **COPT** as the solver.

## If something goes wrong

| What you see | What to do |
|---|---|
| `Invalid signature in public key file` | The licence and COPT versions differ. See step 3. |
| Results name HiGHS, not COPT | COPT could not be used. Check that `coptpy` is installed and both files are in the right folder. |
| Results mention a shortlist | COPT refused the full model because of its size limit without a valid licence. Nutriqo then solves over 1,500 candidates. |
| The licence has expired | Apply again and replace both files. |

## Keep your licence private

- Never commit, post or screenshot `license.dat`, `license.key` or your key. This repository's `.gitignore` blocks the usual file names, but a key pasted into code would not be caught.
- If you publish one by accident, contact <coptsupport@shanshu.ai>. Deleting the file is not enough, because it stays in the Git history.

Official instructions: [COPT installation guide](https://guide.coap.online/copt/en-doc/install.html).
