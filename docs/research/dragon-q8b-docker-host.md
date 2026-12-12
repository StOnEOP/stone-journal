# Radxa Dragon Q8B as a Docker home server

Research for [issue #2](https://github.com/StOnEOP/stone-journal/issues/2) (map: [#1](https://github.com/StOnEOP/stone-journal/issues/1)).
Question: what does the Radxa Dragon Q8B offer for running a small Docker Compose app (a Node server plus SQLite or Postgres) 24/7?

Researched 2026-12-12. "Confirmed" means read on a primary source (Radxa docs/product page, Qualcomm, Docker docs, Docker Hub API, Node.js docs). "Secondary" means a reviewer's measurement, not a vendor statement. "Not confirmed" means no primary source was found.

## TL;DR

- **The model name is real and unambiguous.** The Dragon Q8B is a Radxa SBC on the Qualcomm Snapdragon 8cx Gen 3 (SC8280XP). It is a 64-bit **arm64 (aarch64)** board. Every OS image Radxa lists is 64-bit, so you don't have to worry about a 32-bit userland.
- **RAM:** LPDDR4X, "up to 32 GB". Even the smallest SKU is far more than a Node + Postgres stack needs.
- **Storage:** microSD, a UFS 3.1 module, and **two M.2 2280 M-Key PCIe 3.0 slots (x4 and x2)**. There is no onboard eMMC. For a database with constant writes, **an NVMe SSD is the durable choice**. Radxa publishes no endurance data for microSD or its UFS modules, and microSD is the weakest option for 24/7 writes.
- **OS:** Radxa OS r8 (2026-11-26) ships three arm64 GNOME images: **Debian 13 "trixie"**, **Ubuntu 24.04 "noble"** and **Ubuntu 26.04 "resolute"**, all on the **7.0.11-10-qcom** vendor kernel. The release notes say Radxa "now only supports the Debian Desktop image", while the docs download page links the resolute one. Radxa also documents stock Ubuntu 26.04, Debian testing, Fedora 44, Arch, Armbian and Windows 11.
- **Docker:** Docker's official apt repo supports **Ubuntu 26.04 (Resolute) on arm64** and installs `docker-compose-plugin`. Radxa's own Q8B Docker page installs the distro's `docker.io` package and switches to legacy iptables. It shows a Debian-era Docker 20.10 version string, so treat it as a generic page.
- **Images:** `node:22/24/26` (slim/trixie/alpine) and `postgres:17/18` (Debian and Alpine) all publish `arm64/v8` variants. Node's built-in `node:sqlite` needs no native build. `better-sqlite3` v13+ bundles **prebuilt `linux-arm64` and `linuxmusl-arm64` binaries inside the npm package**, so it installs on Debian- and Alpine-based images without a compiler.
- **Power/thermals (secondary):** about 6 W idle and about 28-36 W under full CPU load, measured by a reviewer. **Active cooling is required.** Radxa sells a dedicated heatsink, and the board needs a 20 V USB-PD supply of at least 60 W.

## Hardware

| Item | Value | Source / trust |
|---|---|---|
| SoC | Qualcomm Snapdragon 8cx Gen 3 (SC8280XP), 5 nm | Radxa docs, Radxa product page, Qualcomm product page: confirmed |
| CPU | 8x 64-bit Kryo: 4x Prime @ 3.0 GHz + 4x Gold @ 2.4 GHz | Radxa docs/product page: confirmed |
| Architecture | arm64 / aarch64 (Ubuntu and Debian ISOs listed as `arm64`, Fedora as `aarch64`). Radxa OS r8 build config: `architecture: arm64`, mmdebstrap `architectures: [arm64]`, so the userland is 64-bit only | Radxa download page; [r8 trixie config.yaml](https://github.com/radxa-build/radxa-dragon-midstream/releases/download/rsdk-r8/radxa-dragon-midstream_trixie_gnome_r8.config.yaml): confirmed |
| RAM | LPDDR4X, 128-bit (8x16), up to 4266 MT/s, **up to 32 GB** | Radxa docs: confirmed. The 8/16/32 GB SKUs come only from retailer listings: secondary |
| Storage | 1x microSD (UHS-I SDR104 per reviewer), 1x UFS module connector (UFS 3.1 Gear 4 x2), 2x M.2 M-Key 2280 (PCIe 3.0 x4 and x2) | Radxa docs/product page: confirmed. No eMMC on the spec list |
| Boot order | USB > microSD > NVMe SSD > UFS module | Radxa Quick Start: confirmed |
| Network | 2x 2.5 GbE (via a QPS615 PCIe bridge); Wi-Fi only through an M.2 E-Key module | Radxa product page: confirmed |
| Power | 20 V USB-C PD (at least 3 A / 60 W recommended; Radxa PD 65 W adapter) or a 12-20 V DC header; no PoE | Radxa Quick Start / product page: confirmed |
| Cooling | 3-pin fan header. Radxa Heatsink 5845B is listed as designed for the Q8B | Radxa product page: confirmed. Whether a fan is *required* comes from the reviewer: secondary |
| Firmware | Standard UEFI (F2 setup). Third-party OSes need "Third-party OS Compatibility Settings" enabled | Radxa docs: confirmed |

### Storage durability for a database

- **NVMe SSD (M.2 2280, PCIe 3.0 x4):** the right home for Postgres data or an SQLite file. Consumer NVMe drives publish TBW ratings that are orders of magnitude above what a personal journal writes. A reviewer measured about 2 GB/s on the x4 slot (secondary).
- **UFS 3.1 module:** fast managed flash. Radxa publishes no endurance or TBW figures for its UFS modules (not confirmed). It's fine for the OS, but less proven for long-term database writes.
- **microSD:** the boot-order default and the medium the Quick Start uses. It has no wear guarantees for constant small writes. Avoid it for the database, and ideally for the OS on a 24/7 box too.
- Practical layout: install the OS on NVMe (Radxa documents "Install System to NVMe SSD"), or keep the OS on UFS/microSD and put Docker's data root or the database volume on NVMe.

## OS images

From the [Radxa Q8B download page](https://docs.radxa.com/en/dragon/q8b/download):

- **Radxa OS r8** (stable; the `r` prefix means stable and `t` means test): `radxa-dragon-midstream_resolute_gnome_r8.output_512.img.xz` for microSD/NVMe and `..._4096.img.xz` for UFS. "Resolute" is Ubuntu 26.04's codename.
  - The [r8 GitHub release](https://github.com/radxa-build/radxa-dragon-midstream/releases/tag/rsdk-r8) (published 2026-11-26) also has `trixie_gnome` (Debian 13; manifest `base-files 13.8+deb13u8`) and `noble_gnome` (Ubuntu 24.04) images. The resolute manifest shows `base-files 14ubuntu6.3`. Its README says "For most systems, Radxa now only supports the Debian Desktop image", which conflicts with the docs download page linking only resolute. For a headless server, either the trixie or the resolute image is a Docker-supported base. Confirmed. Default login is `radxa` / `radxa` (Radxa Quick Start). Radxa says to update with `sudo rsetup` instead of plain `apt upgrade`.
- **Third-party:** the Ubuntu 26.04 desktop ISO (arm64), Debian testing (arm64), Fedora Workstation 44 (aarch64), and Windows 11 ARM64. These all need the BIOS compatibility toggles. Arch Linux ARM images come from Radxa, and Armbian is also documented.
- **Kernel version of Radxa OS: 7.0.11.** The r8 image manifests ([trixie](https://github.com/radxa-build/radxa-dragon-midstream/releases/download/rsdk-r8/radxa-dragon-midstream_trixie_gnome_r8.manifest), [resolute](https://github.com/radxa-build/radxa-dragon-midstream/releases/download/rsdk-r8/radxa-dragon-midstream_resolute_gnome_r8.manifest)) list `linux-image-7.0.11-10-qcom 7.0.11-10`. Armbian's Q8B page lists the same 7.0.11 vendor kernel plus mainline 7.3 ([Radxa Armbian guide](https://docs.radxa.com/dragon/q8b/other-system/armbian)). Confirmed. The trixie manifest also includes `iptables 1.8.11-2` and `systemd 257`.
- Caveat: Radxa's stock-Ubuntu guide notes the installer detected **no wired or Wi-Fi device**. A reader comment on the review says the 2.5 GbE driver isn't in mainline yet (secondary). **Stay on Radxa OS** for a headless server unless you've confirmed Ethernet works on another image.

## Docker Engine and Compose

- **Docker's official repo:** [docs.docker.com/engine/install/ubuntu](https://docs.docker.com/engine/install/ubuntu/) lists Ubuntu Stonking 26.10, **Resolute 26.04 (LTS)**, Noble 24.04 and Jammy 22.04, all 64-bit. The supported architectures include **arm64**, and the apt instructions install `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin` and `docker-compose-plugin`. Confirmed.
  - The repo line uses `${UBUNTU_CODENAME:-$VERSION_CODENAME}` from `/etc/os-release`. On Radxa OS this should resolve to `resolute`. Check with `cat /etc/os-release` before adding the repo.
  - Docker says Ubuntu derivatives are "not officially supported (though it may work)". Radxa OS is a derivative, so this is formally best-effort. Not confirmed on the device.
  - The repo itself has the packages: on 2026-12-12 `download.docker.com` served `binary-arm64` indexes for `debian/dists/trixie`, `ubuntu/dists/resolute` and `ubuntu/dists/noble`, with `docker-ce 5:29.9.3` and `docker-compose-plugin 5.8.1` for arm64 on trixie and resolute. [Docker's Debian page](https://docs.docker.com/engine/install/debian/) lists Debian 13 Trixie and arm64 as supported. Confirmed.
- **Radxa's own Q8B Docker page** ([docker-install](https://docs.radxa.com/en/dragon/q8b/app-dev/virtual-env/docker-install)) says the kernel already has the Docker config enabled. It installs `docker.io`, switches `iptables`/`ip6tables` to `-legacy` via `update-alternatives`, and adds the user to the `docker` group. Its example output, `Docker version 20.10.24+dfsg1`, is Debian bookworm's package, and the page says "Radxa's Debian system". It looks like a shared template from other Radxa boards rather than one tested on the Q8B's Ubuntu 26.04 image. Still, the claim that the kernel config supports Docker is the closest thing to a Radxa statement on cgroups and kernel config.
- **Gotchas to check on the board, none confirmed:** cgroup v2 is the Ubuntu 26.04 default (`stat -fc %T /sys/fs/cgroup` should print `cgroup2fs`). Check whether nftables or iptables-legacy is needed. Radxa recommends legacy, but Docker CE on Ubuntu 26.04 normally works with the nft backend. Try the default first and fall back to Radxa's legacy switch only if networking breaks. Run `docker info` and check its kernel warnings.

## Container images (arm64 availability)

Checked against the Docker Hub API on 2026-12-12:

| Tag | arm64/v8 | Notes |
|---|---|---|
| `node:20` | yes | **Node 20 reached end-of-life on 2026-04-30** (nodejs/Release schedule). The tag was last updated 2026-04-22. Don't use it |
| `node:22-*` (bookworm-slim, trixie-slim, alpine) | yes | Maintenance LTS until 2027-04-30 |
| `node:24-*` (bookworm-slim, trixie-slim, alpine, plain) | yes | Maintenance LTS until 2028-04-30 |
| `node:26-trixie-slim` | yes | Active LTS (since 2026-10-28) until 2029-04-30 |
| `postgres:17`, `postgres:18`, `postgres:17-alpine` | yes | Official image. arm/v5 and v7 variants also exist |

The issue's "Node 20+" floor should be read as **Node 22 at minimum, preferably 24 or 26**.

SQLite from Node:

- **`node:sqlite` (built in):** no native addon, so nothing to compile for arm64. It hasn't needed a flag since v22.13.0/v23.4.0. It is "Stability 1.2 - Release candidate" as of v25.7.0 (Node v26 docs). Confirmed.
- **`better-sqlite3`:** has linux-arm64 prebuilts. The [v13.0.0 release notes](https://github.com/WiseLibs/better-sqlite3/releases/tag/v13.0.0) say it moved to N-API, dropped `prebuild-install`, and that "prebuilt binaries are published directly with the `better-sqlite3` code itself". That is why the GitHub releases have no assets. The npm tarball for the latest version (13.2.0, `engines: node >=22`) contains `prebuilds/linux-arm64.node` and `prebuilds/linuxmusl-arm64.node`, so it works on `node:*-slim` (glibc) and `node:*-alpine` (musl) arm64 images without `python3`/`make`/`g++`. If no prebuilt matches, it falls back to a source build. Confirmed by listing the npm tarball on 2026-12-12.

## Power and thermals for 24/7 use

Radxa publishes no power-consumption or operating-temperature figures (product page checked; not confirmed). Reviewer measurements from [CNX Software](https://www.cnx-software.com/2026/11/30/radxa-dragon-q8b-review-a-qualcomm-snapdragon-8cx-gen-3-sbc-tested-with-armbian-ubuntu/) (secondary, 16 GB board, Armbian, 65 W PD adapter):

- Off: 0.9 W. **Idle: about 6 W** with the fan running. Video playback: 13-19 W. `stress -c 8`: about 35 W at first, settling at about 28-29 W.
- Idle CPU at about 53 °C with the active cooler. One benchmark run throttled and a second did not. The reviewer considers a fan necessary.
- An idle-mostly journal server should sit near the idle figure, roughly 50 kWh a year.

## Could not confirm

- Exact RAM SKUs from Radxa itself (it says only "up to 32 GB"). Check with `free -h`.
- Whether the Radxa OS 7.0.11-qcom kernel config has every option Docker's `check-config.sh` wants. The kernel version itself is now confirmed.
- That Docker CE from Docker's repo installs cleanly on Radxa OS r8. It is the supported Ubuntu release and architecture, but Radxa OS is a derivative and nobody has documented doing it on the Q8B.
- Endurance (TBW) of Radxa UFS modules.
- Official power-draw and thermal limits.
- 2.5 GbE driver status outside Radxa OS. A secondary source says it isn't mainline yet.

## Checks to run on the board over SSH

```sh
uname -m                    # expect aarch64
uname -r                    # kernel version
cat /etc/os-release         # expect UBUNTU_CODENAME=resolute
free -h                     # RAM SKU
lsblk -o NAME,SIZE,TYPE,TRAN,MOUNTPOINT   # what storage is fitted / where / is mounted
stat -fc %T /sys/fs/cgroup  # expect cgroup2fs
```

## Sources

- Radxa Dragon Q8B docs: https://docs.radxa.com/en/dragon/q8b
- Radxa Q8B product page: https://radxa.com/products/dragon/q8b
- Radxa Q8B Quick Start: https://docs.radxa.com/en/dragon/q8b/getting-started/quickly-start
- Radxa Q8B downloads: https://docs.radxa.com/en/dragon/q8b/download
- Radxa Q8B stock Ubuntu: https://docs.radxa.com/en/dragon/q8b/other-system/ubuntu
- Radxa Q8B Docker install: https://docs.radxa.com/en/dragon/q8b/app-dev/virtual-env/docker-install
- Radxa Q8B FAQ: https://docs.radxa.com/en/dragon/q8b/faq
- Qualcomm Snapdragon 8cx Gen 3: https://www.qualcomm.com/products/mobile/snapdragon/pcs-and-tablets/snapdragon-mobile-compute-platforms/snapdragon-8cx-gen-3-compute-platform
- Docker Engine on Ubuntu: https://docs.docker.com/engine/install/ubuntu/
- Docker Hub API, `library/node` and `library/postgres` tags: https://hub.docker.com/_/node, https://hub.docker.com/_/postgres
- Node.js release schedule: https://github.com/nodejs/Release (schedule.json)
- Node.js `node:sqlite` docs: https://nodejs.org/api/sqlite.html
- better-sqlite3 releases: https://github.com/WiseLibs/better-sqlite3/releases (v13.0.0 notes on bundled prebuilds) and the npm tarball: https://registry.npmjs.org/better-sqlite3/latest
- Radxa OS r8 release, manifests and build config: https://github.com/radxa-build/radxa-dragon-midstream/releases/tag/rsdk-r8
- Docker Engine on Debian: https://docs.docker.com/engine/install/debian/
- Docker apt repo indexes: https://download.docker.com/linux/debian/dists/trixie/stable/ and https://download.docker.com/linux/ubuntu/dists/resolute/stable/
- Radxa Q8B Armbian guide: https://docs.radxa.com/dragon/q8b/other-system/armbian
- Secondary: CNX Software review (2026-11-30): https://www.cnx-software.com/2026/11/30/radxa-dragon-q8b-review-a-qualcomm-snapdragon-8cx-gen-3-sbc-tested-with-armbian-ubuntu/

## Implications for SQLite vs Postgres

The board doesn't force the choice. Both stacks run natively on arm64: `postgres:17/18` publish `arm64/v8` images, and on the SQLite side `node:sqlite` is built in while `better-sqlite3` ships linux-arm64 and musl-arm64 prebuilts. Neither needs emulation or a compiler in the image. The board has RAM to spare (up to 32 GB) and about 6 W idle (reviewer), so Postgres's extra container costs little. What matters more is **where the data lives**. Either database should sit on the NVMe SSD, not microSD or the undocumented-endurance UFS module. SQLite's one-file-in-a-volume model makes backups to another machine over Tailscale trivial (`.backup` or a copy of a WAL-checkpointed file). Postgres adds a second service, `pg_dump`, and its own version upgrades. For a single-user journal with low write volume, SQLite (via `better-sqlite3`, or `node:sqlite` once it leaves release-candidate status) is the simpler fit, and the hardware doesn't argue against it. Postgres is the choice only if the app needs to stay close to its current hosted Postgres or Supabase schema and SQL dialect. That is a codebase question, not a board question.
