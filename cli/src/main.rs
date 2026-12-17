//! Elm Aperture delivery tools.
//!
//!     elmapt latest            print the newest delivery folder
//!     elmapt latest -p         ...and make its video previews
//!     elmapt latest -p mega    ...and upload it to MEGA, then copy its
//!                              get.elmapt.com link to the clipboard

mod deliveries;
mod mega;
mod previews;

use std::path::PathBuf;
use std::process::ExitCode;

use clap::{Parser, Subcommand, ValueEnum};

#[derive(Parser)]
#[command(name = "elmapt", version, about = "Elm Aperture delivery tools")]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Finds the newest delivery: the highest ROOT/yyyy/yymmdd_* folder.
    Latest {
        /// Make 720p preview copies of its Export and Video videos in .preview/
        #[arg(short, long)]
        previews: bool,

        /// Where to send it
        #[arg(ignore_case = true)]
        target: Option<Target>,

        /// The drive to look in
        #[arg(long, env = "ELMAPT_ROOT", default_value = "/Volumes/Elm_SSD")]
        root: PathBuf,
    },
}

#[derive(Clone, Copy, ValueEnum)]
enum Target {
    /// Upload to MEGA at /yyyy/yymmdd_*, export a link and copy the
    /// get.elmapt.com link
    Mega,
}

fn main() -> ExitCode {
    let cli = Cli::parse();
    let result = match cli.command {
        Command::Latest {
            previews,
            target,
            root,
        } => latest(&root, previews, target),
    };
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("elmapt: {message}");
            ExitCode::FAILURE
        }
    }
}

fn latest(root: &std::path::Path, make_previews: bool, target: Option<Target>) -> Result<(), String> {
    let delivery = deliveries::latest(root)?;
    println!("{}", delivery.path.display());

    if make_previews {
        previews::make(&delivery.path)?;
    }

    if let Some(Target::Mega) = target {
        let link = mega::deliver(&delivery)?;
        println!("{link}");
        if mega::copy_to_clipboard(&link) {
            println!("Copied.");
        }
    }
    Ok(())
}
