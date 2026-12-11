//! Portable ZIP exports shared by styles and the agent skill bundle.
use anyhow::{Context, Result};
use include_dir::Dir;
use std::{
    collections::BTreeMap,
    fs,
    io::{ErrorKind, Write},
    path::{Path, PathBuf},
};

pub fn collect_builtin(dir: &Dir<'_>, base: &Path, files: &mut BTreeMap<String, Vec<u8>>) {
    for file in dir.files() {
        let relative = file.path().strip_prefix(base).unwrap_or(file.path());
        files.insert(
            relative.to_string_lossy().replace('\\', "/"),
            file.contents().to_vec(),
        );
    }
    for child in dir.dirs() {
        collect_builtin(child, base, files);
    }
}

pub fn pack(files: &BTreeMap<String, Vec<u8>>) -> Result<Vec<u8>> {
    let mut zip = zip::ZipWriter::new(std::io::Cursor::new(Vec::new()));
    let options = zip::write::SimpleFileOptions::default()
        .compression_method(zip::CompressionMethod::Deflated);
    for (name, bytes) in files {
        zip.start_file(name.as_str(), options)?;
        zip.write_all(bytes)?;
    }
    Ok(zip.finish()?.into_inner())
}

/// Publish a complete archive under a free name, even if two exports race.
pub fn save(folder: &Path, base: &str, suffix: &str, bytes: &[u8]) -> Result<PathBuf> {
    fs::create_dir_all(folder)?;
    let mut tmp = tempfile::NamedTempFile::new_in(folder)?;
    tmp.write_all(bytes)?;
    let mut copy = 1u32;
    loop {
        let name = if copy == 1 {
            format!("{base}{suffix}")
        } else {
            format!("{base} ({copy}){suffix}")
        };
        let path = folder.join(name);
        match tmp.persist_noclobber(&path) {
            Ok(_) => return Ok(path),
            Err(error) if error.error.kind() == ErrorKind::AlreadyExists => {
                tmp = error.file;
                copy += 1;
            }
            Err(error) => return Err(error).with_context(|| format!("Writing {}", path.display())),
        }
    }
}
