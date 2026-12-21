// Names the release asset this binary updates from (see src/update.rs).
fn main() {
    let target = std::env::var("TARGET").unwrap_or_default();
    let suffix = if target.contains("windows") { ".exe" } else { "" };
    println!("cargo:rustc-env=BUNKIALO_TARGET={target}");
    println!("cargo:rustc-env=BUNKIALO_EXE_SUFFIX={suffix}");
    println!("cargo:rerun-if-env-changed=BUNKIALO_RELEASE");
    println!("cargo:rerun-if-changed=build.rs");
}
