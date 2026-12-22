//! Media generators behind Google AI Studio, Google Cloud, OpenRouter and OpenAI. Claude writes
//! every text and prompt; these calls send it unchanged and add only the transport fields each
//! API needs.
pub mod aistudio;
pub mod cache;
pub mod cloud;
pub mod gauth;
pub mod openai;
pub mod openrouter;

use crate::env::{self, Keys};
use anyhow::{Result, anyhow, bail};
use cache::Cache;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeSet,
    path::{Path, PathBuf},
    sync::Mutex,
    time::Duration,
};

/// A preconfigured set of models for one provider.
pub struct Route {
    pub speech: &'static str,
    pub voice: &'static str,
    pub transcription: &'static str,
    pub music: &'static str,
}
pub const LYRIA_4: &str = "lyria-4";
/// The default route (decided 2026-10-31: OpenRouter credits are limited).
pub const AI_STUDIO: Route = Route {
    speech: "gemini-3.8-flash-tts",
    // House voice, chosen by ear on 2026-10-31 (Charon was as good but is heard more often).
    voice: "Sadaltager",
    transcription: "gemini-transcribe-1",
    music: LYRIA_4,
};
/// The alternative route; ElevenLabs is only available here.
pub const OPENROUTER: Route = Route {
    speech: "elevenlabs/eleven-v4-turbo",
    voice: "daniel",
    transcription: "microsoft/mai-transcribe-2",
    music: "google/lyria-3-pro-preview",
};

/// The models that write down what the user says into the start page when the user chose
/// none, in the order they are tried: Google's (through Google Cloud or AI Studio), OpenAI's,
/// OpenRouter's. Setup can name another (`dictationModel`).
pub const DICTATION_GOOGLE: &str = AI_STUDIO.transcription;
pub const DICTATION_OPENAI: &str = "gpt-transcribe";
pub const DICTATION_OPENROUTER: &str = OPENROUTER.transcription;
/// The longest dictation the start page sends.
pub const MOST_DICTATION_SECONDS: f64 = 600.0;

/// Default models for writing a style from pictures or a film. An explicit styleModel wins.
pub const STYLE_GOOGLE: &str = "gemini-4-neon";
pub const STYLE_OPENAI: &str = "gpt-6.1-sol";
/// Google's style model under its name on OpenRouter.
pub const STYLE_OPENROUTER: &str = "google/gemini-4-neon";

/// Model IDs that begin like this are OpenAI's.
const OPENAI_PREFIXES: &[&str] = &["gpt-", "whisper-", "tts-"];

/// What the keys there are can do, on whichever way. None of it is needed for a film: picture,
/// on-screen text, sound effects and the user's own voice work without a key.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Capabilities {
    /// Narration by a TTS model.
    pub ai_voice: bool,
    /// Word times measured by a transcription model, for a TTS take or the user's recording.
    pub transcription: bool,
    /// Generated music.
    pub music: bool,
    /// Speaking instead of typing on the start page.
    pub dictation: bool,
    /// A style written from pictures.
    pub style: bool,
}

/// OpenAI writes down dictations and styles; voice, word times and music need one of the
/// other ways.
pub fn capabilities(ready: impl Fn(Provider) -> bool) -> Capabilities {
    let film = [
        Provider::AiStudio,
        Provider::GoogleCloud,
        Provider::OpenRouter,
    ]
    .into_iter()
    .any(&ready);
    Capabilities {
        ai_voice: film,
        transcription: film,
        music: film,
        dictation: film || ready(Provider::OpenAi),
        style: film || ready(Provider::OpenAi),
    }
}

/// Who carries a request. `of` names the provider a model ID belongs to, where Google's
/// models are `AiStudio`; `GoogleCloud` is the other way to the same models, taken when its
/// key is saved.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Provider {
    AiStudio,
    OpenRouter,
    GoogleCloud,
    OpenAi,
}
impl Provider {
    /// OpenRouter IDs name their vendor (`vendor/model`), OpenAI IDs begin with `gpt-`,
    /// `whisper-` or `tts-`, and every other ID is Google's.
    pub fn of(model: &str) -> Self {
        if model.contains('/') {
            Self::OpenRouter
        } else if OPENAI_PREFIXES
            .iter()
            .any(|prefix| model.starts_with(prefix))
        {
            Self::OpenAi
        } else {
            Self::AiStudio
        }
    }
    /// One of Google's two ways to its own models.
    pub fn google(self) -> bool {
        matches!(self, Self::AiStudio | Self::GoogleCloud)
    }
    pub fn key(self) -> &'static str {
        match self {
            Self::AiStudio => env::GEMINI,
            Self::OpenRouter => env::OPENROUTER,
            Self::GoogleCloud => env::GOOGLE_CLOUD,
            Self::OpenAi => env::OPENAI,
        }
    }
    pub fn label(self) -> &'static str {
        match self {
            Self::AiStudio => "Google AI Studio",
            Self::OpenRouter => "OpenRouter",
            Self::GoogleCloud => "Google Cloud",
            Self::OpenAi => "OpenAI",
        }
    }
}

/// OpenAI film generation is not supported by this client.
pub fn openai_for_film(model: &str) -> anyhow::Error {
    anyhow!(
        "{model} is an OpenAI model. OpenAI supports dictations and style creation here. Use a Google or OpenRouter model for the film"
    )
}

/// Whether a way can be asked: its key is there, or for Google Cloud the user's Google sign-in
/// with a project to bill. The one answer Setup, the start page and every request share.
pub fn ready(
    keys: &Keys,
    sign_in: Option<&gauth::Adc>,
    place: &cloud::Place,
    route: Provider,
) -> bool {
    keys.get(route.key()).is_some()
        || (route == Provider::GoogleCloud && sign_in.is_some() && place.project.is_some())
}

/// Prefer the Gemini API for music, even with a Cloud project configured.
/// Other providers keep their own defaults when there is no Gemini key.
const MUSIC_ORDER: &[(Provider, &str)] = &[
    (Provider::AiStudio, AI_STUDIO.music),
    (Provider::GoogleCloud, cloud::MUSIC),
    (Provider::OpenRouter, OPENROUTER.music),
];

pub fn usual_music(ready: impl Fn(Provider) -> bool) -> &'static str {
    MUSIC_ORDER
        .iter()
        .find(|(route, _)| ready(*route))
        .map_or(AI_STUDIO.music, |(_, model)| model)
}

/// The ways a dictation tries when the user chose no model, in order, with each one's model.
fn dictation_order(place: &cloud::Place) -> [(Provider, &'static str); 4] {
    let mut order = [
        (Provider::GoogleCloud, place.transcription()),
        (Provider::AiStudio, DICTATION_GOOGLE),
        (Provider::OpenAi, DICTATION_OPENAI),
        (Provider::OpenRouter, DICTATION_OPENROUTER),
    ];
    // Prefer Transcribe 1 when both Google keys are configured and Cloud only serves 3.5.
    if place.transcription() != DICTATION_GOOGLE {
        order.swap(0, 1);
    }
    order
}

pub fn usual_dictation(ready: impl Fn(Provider) -> bool, place: &cloud::Place) -> &'static str {
    dictation_order(place)
        .into_iter()
        .find(|(route, _)| ready(*route))
        .map_or(DICTATION_GOOGLE, |(_, model)| model)
}

/// Word timings require a film provider. OpenRouter has no Transcribe 1 endpoint.
pub fn usual_transcription(ready: impl Fn(Provider) -> bool, place: &cloud::Place) -> &'static str {
    usual_dictation(|route| route != Provider::OpenAi && ready(route), place)
}

/// The ways a style is written when the user chose no model, in order, with each one's model.
/// OpenRouter carries Google's model, so a daily limit at Google hands over to the same model.
const STYLE_ORDER: &[(Provider, &str)] = &[
    (Provider::GoogleCloud, STYLE_GOOGLE),
    (Provider::AiStudio, STYLE_GOOGLE),
    (Provider::OpenRouter, STYLE_GOOGLE),
    (Provider::OpenAi, STYLE_OPENAI),
];

/// The style model when the user chose none: the one of the first way that is ready.
pub fn usual_style(ready: impl Fn(Provider) -> bool) -> &'static str {
    STYLE_ORDER
        .iter()
        .find(|(route, _)| ready(*route))
        .map_or(STYLE_GOOGLE, |(_, model)| model)
}

/// The models a way is used with unless the user, a style or a film names others, by job
/// (`voice`, `timings`, `music`, `dictation`, `style`). OpenAI writes down dictations and
/// writes styles; it makes no part of a film.
pub fn usual_models(route: Provider, place: &cloud::Place) -> Vec<(&'static str, String)> {
    let on = |model: &str| Generators::model_on(route, model);
    let mut models = Vec::new();
    if route != Provider::OpenAi {
        models.push(("voice", on(AI_STUDIO.speech)));
        models.push((
            "timings",
            usual_transcription(|way| way == route, place).into(),
        ));
        models.push(("music", usual_music(|way| way == route).to_string()));
    }
    if let Some((_, model)) = dictation_order(place).iter().find(|(way, _)| *way == route) {
        models.push(("dictation", on(model)));
    }
    if let Some((_, model)) = STYLE_ORDER.iter().find(|(way, _)| *way == route) {
        models.push(("style", on(model)));
    }
    models
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Word {
    pub text: String,
    pub start: f64,
    pub end: f64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Transcript {
    pub model: String,
    /// Text of the timed pass.
    pub text: String,
    pub words: Vec<Word>,
    /// Text of a separate pass biased to the supplied terms.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub biased: Option<String>,
}

pub struct SpeechRequest<'a> {
    pub model: &'a str,
    pub voice: &'a str,
    pub style: Option<&'a str>,
    pub text: &'a str,
}

pub struct TranscribeRequest<'a> {
    pub model: &'a str,
    pub language: Option<&'a str>,
    pub terms: &'a [String],
}

/// What the user said, written out to be read: no fillers, no false starts.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dictation {
    pub text: String,
    pub model: String,
    pub route: Provider,
}

/// A picture as a model is shown it.
#[derive(Debug, Clone)]
pub struct Picture {
    pub mime: &'static str,
    pub bytes: Vec<u8>,
}

/// What a style model is asked: the rules it follows, the material in words, and the pictures.
pub struct StyleRequest<'a> {
    pub instructions: &'a str,
    pub material: &'a str,
    pub pictures: &'a [Picture],
}

/// What a model wrote, with the model and the way that carried it.
#[derive(Debug, Clone)]
pub struct Written {
    pub text: String,
    pub model: String,
    pub route: Provider,
}

pub struct Generated {
    pub bytes: Vec<u8>,
    pub cached: bool,
    /// The way that made it: another one than the model's own when that was at its limit.
    pub route: Provider,
}

/// The same model through OpenRouter, for when Google is at its daily limit.
pub fn openrouter_twin(model: &str) -> Option<String> {
    if Provider::of(model) != Provider::AiStudio
        || model == LYRIA_4
        || model == AI_STUDIO.transcription
    {
        return None;
    }
    Some(if model.starts_with("lyria") {
        OPENROUTER.music.to_string()
    } else {
        format!("google/{model}")
    })
}

fn is_rate_limit(error: &anyhow::Error) -> bool {
    error.to_string().contains(" returned 429")
}

/// A provider turning this key or this model away: not signed in for it, not allowed, not there.
fn is_refusal(error: &anyhow::Error) -> bool {
    let text = error.to_string();
    [" returned 401", " returned 403", " returned 404"]
        .iter()
        .any(|status| text.contains(status))
}

/// A music model answering without music now and then: no audio at all, or Google's
/// copyright/recitation block on a prompt that goes through a moment later. Both came up in a
/// live run and passed when asked again with the very same prompt.
fn music_hiccup(error: &anyhow::Error) -> bool {
    let text = format!("{error:#}").to_ascii_lowercase();
    text.contains("no music audio")
        || text.contains("returned no audio")
        || text.contains("recitation")
}

/// Asks once more when the first answer is a hiccup, and says so; a second failure stands.
async fn once_more<T, Fut>(
    what: &str,
    hiccup: fn(&anyhow::Error) -> bool,
    mut ask: impl FnMut() -> Fut,
) -> Result<T>
where
    Fut: std::future::Future<Output = Result<T>>,
{
    match ask().await {
        Err(error) if hiccup(&error) => {
            let first: String = format!("{error:#}").chars().take(160).collect();
            eprintln!("{what}: no usable answer this time ({first}); asking once more");
            ask().await
        }
        result => result,
    }
}

/// One HTTP client for the whole program, so its connections are reused.
fn client() -> Result<reqwest::Client> {
    static CLIENT: std::sync::OnceLock<reqwest::Client> = std::sync::OnceLock::new();
    if let Some(client) = CLIENT.get() {
        return Ok(client.clone());
    }
    let client = reqwest::Client::builder()
        .user_agent(concat!("superint-video/", env!("CARGO_PKG_VERSION")))
        .connect_timeout(Duration::from_secs(20))
        .build()?;
    Ok(CLIENT.get_or_init(|| client).clone())
}

/// Headers added to a request, such as who is asking.
pub(crate) fn with_headers(
    request: reqwest::RequestBuilder,
    headers: &[(&str, String)],
) -> reqwest::RequestBuilder {
    headers.iter().fold(request, |request, (name, value)| {
        request.header(*name, value)
    })
}

/// The `text` of a transcription answer.
fn text_of(value: &Value) -> String {
    value["text"]
        .as_str()
        .unwrap_or_default()
        .trim()
        .to_string()
}

pub struct Generators {
    http: reqwest::Client,
    pub keys: Keys,
    cache: Cache,
    /// Where requests to Google Cloud go.
    pub cloud: cloud::Place,
    /// The user's Google sign-in, used for Google Cloud when no key is saved.
    pub google: Option<gauth::Adc>,
    /// OpenAI's address for the region chosen in Setup.
    pub openai: &'static str,
    /// Ways and models (`route model`) at their limit in this run: the next requests skip them.
    limited: Mutex<BTreeSet<String>>,
}

impl Generators {
    pub fn new(keys: Keys, cache_dir: impl Into<PathBuf>) -> Result<Self> {
        Self::with(
            keys,
            cache_dir,
            &crate::home::Settings::current(),
            gauth::find(),
        )
    }

    /// `new` with the settings and the Google sign-in the caller has already read.
    pub fn with(
        keys: Keys,
        cache_dir: impl Into<PathBuf>,
        settings: &crate::home::Settings,
        google: Option<gauth::Adc>,
    ) -> Result<Self> {
        let cloud = cloud::Place::of(&keys, settings, google.as_ref());
        Ok(Self {
            http: client()?,
            keys,
            cache: Cache::new(cache_dir),
            cloud,
            google,
            openai: openai::base(settings.open_ai_region.as_deref()),
            limited: Mutex::new(BTreeSet::new()),
        })
    }

    /// Ways and models that were at their limit or turned the request away in this run.
    pub fn limited(&self) -> Vec<String> {
        self.limited
            .lock()
            .map(|set| set.iter().cloned().collect())
            .unwrap_or_default()
    }

    /// Whether a way can be asked (see `ready`).
    pub fn ready(&self, route: Provider) -> bool {
        ready(&self.keys, self.google.as_ref(), &self.cloud, route)
    }

    fn is_limited(&self, route: Provider, model: &str) -> bool {
        self.limited
            .lock()
            .is_ok_and(|set| set.contains(&format!("{route:?} {model}")))
    }

    /// The ways a model can go with the keys there are, best first: Google's models through
    /// Google Cloud, then AI Studio, then their twin on OpenRouter, without the ways that hit
    /// their limit in this run while another is left. Without a key, the model's own way,
    /// whose request then fails with the message that names the missing key.
    fn routes(&self, model: &str) -> Vec<Provider> {
        let provider = Provider::of(model);
        // A Lyria 4 request must never turn into a paid Lyria 3 Pro generation.
        if !provider.google() || model == LYRIA_4 {
            return vec![provider];
        }
        let mut routes: Vec<Provider> = [Provider::GoogleCloud, Provider::AiStudio]
            .into_iter()
            .filter(|&route| {
                self.ready(route)
                    && (model != AI_STUDIO.transcription
                        || route != Provider::GoogleCloud
                        || self.cloud.transcription() == model)
            })
            .collect();
        if self.ready(Provider::OpenRouter) && openrouter_twin(model).is_some() {
            routes.push(Provider::OpenRouter);
        }
        let open: Vec<Provider> = routes
            .iter()
            .copied()
            // Under the name the model has on that way, as `across` took note of it.
            .filter(|&route| !self.is_limited(route, &Self::model_on(route, model)))
            .collect();
        match (open.is_empty(), routes.is_empty()) {
            (false, _) => open,
            (true, false) => routes,
            (true, true) => vec![Provider::AiStudio],
        }
    }

    /// The ways a model can go, each with the model's name there.
    fn ways(&self, model: &str) -> Vec<(Provider, String)> {
        self.routes(model)
            .into_iter()
            .map(|route| (route, Self::model_on(route, model)))
            .collect()
    }

    /// The model's ID on a way: its twin on OpenRouter, its Google Cloud name there.
    fn model_on(route: Provider, model: &str) -> String {
        match route {
            Provider::OpenRouter => openrouter_twin(model).unwrap_or_else(|| model.to_string()),
            Provider::GoogleCloud => cloud::model(model).to_string(),
            Provider::AiStudio | Provider::OpenAi => model.to_string(),
        }
    }

    /// The way that will carry this model with the keys there are, or the error that says
    /// which key is missing. Asked before any request, so a job fails before it costs anything.
    pub fn reachable(&self, model: &str) -> Result<Provider> {
        if Provider::of(model) == Provider::OpenAi {
            return Err(openai_for_film(model));
        }
        let route = self.routes(model)[0];
        if model == AI_STUDIO.transcription
            && !self.ready(route)
            && self.ready(Provider::GoogleCloud)
        {
            bail!(
                "gemini-transcribe-1 needs Google AI Studio or a Cloud project in eu or us. Choose the recommended models in Setup to use your current location."
            );
        }
        if !self.ready(route) {
            self.keys.require(route.key())?;
        }
        Ok(route)
    }

    /// Asks each way in turn until one answers. A rate limit hands over to the next way and
    /// keeps the limited one out for the rest of this run; after the retries in `send`, a 429
    /// means the day's quota, so waiting would only stop the film. So does a way that turns the
    /// request away (not signed in for it, not allowed, model not there) while another way is
    /// set up: the film should not stop over the one that does not work. Any other error stops.
    async fn across<T, Fut>(
        &self,
        tries: Vec<(Provider, String)>,
        mut ask: impl FnMut(Provider, String) -> Fut,
    ) -> Result<(T, Provider, String)>
    where
        Fut: std::future::Future<Output = Result<T>>,
    {
        for (index, (route, model)) in tries.iter().enumerate() {
            match ask(*route, model.clone()).await {
                Ok(value) => return Ok((value, *route, model.clone())),
                Err(error) => match tries.get(index + 1) {
                    Some((next, other)) if is_rate_limit(&error) || is_refusal(&error) => {
                        if let Ok(mut set) = self.limited.lock()
                            && set.insert(format!("{route:?} {model}"))
                        {
                            let why = if is_rate_limit(&error) {
                                "is at its limit".to_string()
                            } else {
                                // The provider's answer on one line, as far as it says why.
                                let said = format!("{error:#}")
                                    .split_whitespace()
                                    .collect::<Vec<_>>()
                                    .join(" ");
                                let said: String = said.chars().take(160).collect();
                                format!("was turned away ({said})")
                            };
                            eprintln!(
                                "{}: {model} {why}, using {other} through {} for the rest of this run",
                                route.label(),
                                next.label()
                            );
                        }
                    }
                    _ => return Err(error),
                },
            }
        }
        bail!("No way to reach the model")
    }

    /// A result cached under any of the model's names on its ways.
    fn cached<T>(model: &str, look: impl Fn(&str) -> Option<T>) -> Option<(T, Provider)> {
        let own = Provider::of(model);
        let mut names = vec![(own, model.to_string())];
        if own.google() {
            for route in [Provider::GoogleCloud, Provider::OpenRouter] {
                let name = Self::model_on(route, model);
                if names.iter().all(|(_, known)| *known != name) {
                    names.push((route, name));
                }
            }
        }
        names
            .into_iter()
            .find_map(|(route, name)| look(&name).map(|found| (found, route)))
    }

    pub fn speech_key(request: &SpeechRequest<'_>, take: u32) -> String {
        Cache::key(&json!({
            "job": "speech",
            "model": request.model,
            "voice": request.voice,
            "style": request.style,
            "text": request.text,
            "take": take,
        }))
    }

    pub fn is_cached(&self, key: &str) -> bool {
        self.cache.contains(key)
    }

    /// One take of Claude's text, sent unchanged. Different take numbers are separate requests.
    pub async fn speech(&self, request: &SpeechRequest<'_>, take: u32) -> Result<Generated> {
        let key = |model: &str| {
            let asked = SpeechRequest {
                model,
                voice: request.voice,
                style: request.style,
                text: request.text,
            };
            Self::speech_key(&asked, take)
        };
        if let Some((bytes, route)) =
            Self::cached(request.model, |name| self.cache.bytes(&key(name)))
        {
            return Ok(Generated {
                bytes,
                cached: true,
                route,
            });
        }
        if Provider::of(request.model) == Provider::OpenAi {
            return Err(openai_for_film(request.model));
        }
        let (bytes, route, model) = self
            .across(self.ways(request.model), |route, model| async move {
                let asked = SpeechRequest {
                    model: &model,
                    voice: request.voice,
                    style: request.style,
                    text: request.text,
                };
                match route {
                    Provider::GoogleCloud => cloud::speech(self, &asked).await,
                    Provider::AiStudio => aistudio::speech(self, &asked).await,
                    _ => openrouter::speech(self, &asked).await,
                }
            })
            .await?;
        self.cache.put_bytes(&key(&model), &bytes)?;
        Ok(Generated {
            bytes,
            cached: false,
            route,
        })
    }

    pub async fn transcribe(
        &self,
        audio: &Path,
        request: &TranscribeRequest<'_>,
    ) -> Result<(Transcript, bool)> {
        let bytes = std::fs::read(audio)?;
        // The audio is hashed once for every name the transcript may be cached under.
        let digest = hex::encode(Sha256::digest(&bytes));
        let key = |model: &str| {
            let asked = TranscribeRequest {
                model,
                language: request.language,
                terms: request.terms,
            };
            Self::transcribe_key(&asked, &digest)
        };
        if let Some((transcript, _)) =
            Self::cached(request.model, |name| self.cache.json(&key(name)))
        {
            return Ok((transcript, true));
        }
        if Provider::of(request.model) == Provider::OpenAi {
            return Err(openai_for_film(request.model));
        }
        let bytes = &bytes;
        let (transcript, _, model) = self
            .across(self.ways(request.model), |route, model| async move {
                let asked = TranscribeRequest {
                    model: &model,
                    language: request.language,
                    terms: request.terms,
                };
                match route {
                    Provider::GoogleCloud => cloud::transcribe(self, audio, &asked).await,
                    Provider::AiStudio => {
                        aistudio::transcribe(self, audio, bytes.to_vec(), &asked).await
                    }
                    _ => openrouter::transcribe(self, audio, &asked).await,
                }
            })
            .await?;
        self.cache.put_json(&key(&model), &transcript)?;
        Ok((transcript, false))
    }

    /// The cache key of a transcript: the request and the SHA-256 of the audio, in hex.
    fn transcribe_key(request: &TranscribeRequest<'_>, digest: &str) -> String {
        Cache::key(&json!({
            "job": "transcribe",
            "model": request.model,
            "language": request.language,
            "terms": request.terms,
            "audio": digest,
        }))
    }

    /// The first transcript any of the models can give: a cached one from any model first,
    /// then each model in order, so a fallback steps in when the first hits a rate limit.
    pub async fn transcribe_first(
        &self,
        audio: &Path,
        requests: &[TranscribeRequest<'_>],
    ) -> Result<(Transcript, bool)> {
        let digest = hex::encode(Sha256::digest(std::fs::read(audio)?));
        for request in requests {
            if let Some(transcript) = self.cache.json(&Self::transcribe_key(request, &digest)) {
                return Ok((transcript, true));
            }
        }
        let mut failure = anyhow!("No transcription model given");
        for request in requests {
            match self.transcribe(audio, request).await {
                Ok(result) => return Ok(result),
                Err(error) => {
                    eprintln!("transcribe: {} failed: {error:#}", request.model);
                    failure = error;
                }
            }
        }
        Err(failure)
    }

    /// The ways a dictation goes, best first, each with its model: the user's model on its
    /// ways, else the usual model of each way that is ready (`dictation_order`).
    pub fn dictation_tries(&self, chosen: Option<&str>) -> Vec<(Provider, String)> {
        if let Some(model) = chosen {
            return self.ways(model);
        }
        let tries: Vec<(Provider, String)> = dictation_order(&self.cloud)
            .iter()
            .filter(|(route, _)| self.ready(*route))
            .map(|(route, model)| (*route, Self::model_on(*route, model)))
            .collect();
        if tries.is_empty() {
            return vec![(Provider::AiStudio, DICTATION_GOOGLE.into())];
        }
        tries
    }

    /// Writes down a recording of the user, a WAV file. A rate limit hands over to the next
    /// way, as for a film. Each provider has its own model, because a dictation is only text
    /// and any transcription model will do. Nothing is cached: no two dictations are the same.
    pub async fn dictate(&self, wav: &[u8], chosen: Option<&str>) -> Result<Dictation> {
        let (text, route, model) = self
            .across(self.dictation_tries(chosen), |route, model| async move {
                match route {
                    Provider::GoogleCloud => cloud::dictate(self, wav, &model).await,
                    Provider::AiStudio => aistudio::dictate(self, wav.to_vec(), &model).await,
                    Provider::OpenAi => openai::dictate(self, wav, &model).await,
                    Provider::OpenRouter => openrouter::dictate(self, wav, &model).await,
                }
            })
            .await?;
        Ok(Dictation { text, model, route })
    }

    /// The ways a style is written, best first, each with its model: the user's model on its
    /// ways, else the usual model of each way that is ready (`STYLE_ORDER`).
    pub fn style_tries(&self, chosen: Option<&str>) -> Vec<(Provider, String)> {
        if let Some(model) = chosen {
            return self.ways(model);
        }
        let tries: Vec<(Provider, String)> = STYLE_ORDER
            .iter()
            .filter(|(route, _)| self.ready(*route))
            .map(|(route, model)| (*route, Self::model_on(*route, model)))
            .collect();
        if tries.is_empty() {
            return vec![(Provider::AiStudio, STYLE_GOOGLE.into())];
        }
        tries
    }

    /// Shows a model the pictures and the material and returns what it wrote. A way that is at
    /// its limit or refuses this key or model (a sign-in without the rights, a model a key does
    /// not see) hands over to the next one: a style is asked for by a person who is waiting,
    /// and any of their keys will do. When every way fails, the first failure is the answer.
    /// Nothing is cached: asking again is how the user gets another take on the same pictures.
    pub async fn write_style(
        &self,
        request: &StyleRequest<'_>,
        chosen: Option<&str>,
    ) -> Result<Written> {
        let mut first = None;
        for (route, model) in self.style_tries(chosen) {
            let written = match route {
                Provider::GoogleCloud => cloud::write(self, &model, request).await,
                Provider::AiStudio => aistudio::write(self, &model, request).await,
                Provider::OpenAi => openai::write(self, &model, request).await,
                Provider::OpenRouter => openrouter::write(self, &model, request).await,
            };
            match written {
                Ok(text) => return Ok(Written { text, model, route }),
                Err(error) if is_rate_limit(&error) || is_refusal(&error) => {
                    eprintln!(
                        "style: {} did not take {model} ({}); trying the next way",
                        route.label(),
                        format!("{error:#}").chars().take(160).collect::<String>()
                    );
                    first.get_or_insert(error);
                }
                Err(error) => return Err(error),
            }
        }
        Err(first.unwrap_or_else(|| anyhow!("No way to reach a style model")))
    }

    pub fn music_key(model: &str, prompt: &str, variant: u32) -> String {
        Cache::key(&json!({"job": "music", "model": model, "prompt": prompt, "variant": variant}))
    }

    /// One variant of Claude's music prompt, sent unchanged.
    pub async fn music(&self, model: &str, prompt: &str, variant: u32) -> Result<Generated> {
        let key = |name: &str| Self::music_key(name, prompt, variant);
        if let Some((bytes, route)) = Self::cached(model, |name| self.cache.bytes(&key(name))) {
            return Ok(Generated {
                bytes,
                cached: true,
                route,
            });
        }
        if Provider::of(model) == Provider::OpenAi {
            return Err(openai_for_film(model));
        }
        let (bytes, route, name) = self
            .across(self.ways(model), |route, name| async move {
                let label = format!("music: {} on {}", name, route.label());
                once_more(&label, music_hiccup, || async {
                    match route {
                        Provider::GoogleCloud => cloud::music(self, &name, prompt).await,
                        Provider::AiStudio => aistudio::music(self, &name, prompt).await,
                        _ => openrouter::music(self, &name, prompt).await,
                    }
                })
                .await
            })
            .await?;
        self.cache.put_bytes(&key(&name), &bytes)?;
        Ok(Generated {
            bytes,
            cached: false,
            route,
        })
    }

    /// Whether a key sees a model, by a lookup: 200 yes, 404 no, anything else the provider's
    /// answer as the error.
    pub(crate) async fn probe(
        &self,
        provider: Provider,
        request: reqwest::RequestBuilder,
    ) -> Result<bool> {
        let response = request
            .timeout(Duration::from_secs(20))
            .send()
            .await
            .map_err(|e| self.transport(e))?;
        match response.status().as_u16() {
            200 => Ok(true),
            404 => Ok(false),
            _ => Err(self.failure(provider, response).await),
        }
    }

    /// Sends with up to three retries on rate limits, server errors and dropped connections.
    pub(crate) async fn send(
        &self,
        provider: Provider,
        make: impl Fn() -> reqwest::RequestBuilder,
    ) -> Result<reqwest::Response> {
        let mut delay = Duration::from_secs(2);
        for attempt in 0..4 {
            let last = attempt == 3;
            match make().send().await {
                Ok(response) if response.status().is_success() => return Ok(response),
                Ok(response) => {
                    let status = response.status();
                    let retry = status.as_u16() == 429 || status.is_server_error();
                    if !retry || last {
                        return Err(self.failure(provider, response).await);
                    }
                    let retry_after = response
                        .headers()
                        .get("retry-after")
                        .and_then(|v| v.to_str().ok())
                        .and_then(|v| v.parse::<u64>().ok());
                    if let Some(seconds) = retry_after {
                        // A daily quota does not clear within a retry.
                        if seconds > 300 {
                            return Err(self.failure(provider, response).await);
                        }
                        delay = Duration::from_secs(seconds.clamp(1, 60));
                    }
                    eprintln!(
                        "{}: {status}, retrying in {} s",
                        provider.label(),
                        delay.as_secs()
                    );
                }
                Err(error) if !last && (error.is_timeout() || error.is_connect()) => {
                    eprintln!(
                        "{}: {}, retrying in {} s",
                        provider.label(),
                        self.transport(error),
                        delay.as_secs()
                    );
                }
                Err(error) => return Err(self.transport(error)),
            }
            tokio::time::sleep(delay).await;
            delay *= 2;
        }
        unreachable!("the last attempt returns")
    }

    /// Transport errors without the URL, with any key value removed.
    pub(crate) fn transport(&self, error: reqwest::Error) -> anyhow::Error {
        anyhow!(self.keys.redact(&error.without_url().to_string()))
    }

    pub(crate) async fn failure(
        &self,
        provider: Provider,
        response: reqwest::Response,
    ) -> anyhow::Error {
        let status = response.status();
        let body = response.text().await.unwrap_or_default();
        self.failed(provider, status, &body)
    }

    /// `failure` for an answer whose body was already read.
    pub(crate) fn failed(
        &self,
        provider: Provider,
        status: reqwest::StatusCode,
        body: &str,
    ) -> anyhow::Error {
        let message = serde_json::from_str::<Value>(body)
            .ok()
            .and_then(|value| {
                value["error"]["message"]
                    .as_str()
                    .or(value["error"].as_str())
                    .or(value["message"].as_str())
                    .map(str::to_string)
            })
            .unwrap_or_else(|| body.to_string());
        let message: String = message.chars().take(1500).collect();
        anyhow!(
            "{} returned {status}: {}",
            provider.label(),
            self.keys.redact(message.trim())
        )
    }
}

/// Room for the model's thinking and a whole look contract.
pub(crate) const STYLE_MOST_TOKENS: u32 = 24_000;
/// A style model looks at up to a dozen pictures and thinks before it writes.
pub(crate) const STYLE_TIMEOUT: Duration = Duration::from_secs(360);

/// A style request as Google's `generateContent` takes it, on AI Studio and Google Cloud alike.
pub(crate) fn gemini_style_body(request: &StyleRequest<'_>) -> Value {
    use base64::{Engine, engine::general_purpose::STANDARD as B64};
    let mut parts = vec![json!({"text": request.material})];
    parts.extend(request.pictures.iter().map(|picture| {
        json!({"inlineData": {"mimeType": picture.mime, "data": B64.encode(&picture.bytes)}})
    }));
    json!({
        "systemInstruction": {"parts": [{"text": request.instructions}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"maxOutputTokens": STYLE_MOST_TOKENS},
    })
}

/// The text of a `generateContent` answer without the model's thinking, or why there is none.
pub(crate) fn gemini_text(provider: Provider, value: &Value) -> Result<String> {
    if let Some(reason) = value["promptFeedback"]["blockReason"].as_str() {
        bail!("{} blocked the request: {reason}", provider.label());
    }
    let candidate = &value["candidates"][0];
    let text: String = candidate["content"]["parts"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|part| part["thought"] != true)
        .filter_map(|part| part["text"].as_str())
        .collect();
    if text.trim().is_empty() {
        let reason = candidate["finishReason"]
            .as_str()
            .unwrap_or("no reason given");
        bail!("{} returned no text ({reason})", provider.label());
    }
    Ok(text)
}

/// A style request as a chat completion, the shape OpenAI and OpenRouter share.
pub(crate) fn chat_style_body(model: &str, request: &StyleRequest<'_>) -> Value {
    use base64::{Engine, engine::general_purpose::STANDARD as B64};
    let mut content = vec![json!({"type": "text", "text": request.material})];
    content.extend(request.pictures.iter().map(|picture| {
        let url = format!(
            "data:{};base64,{}",
            picture.mime,
            B64.encode(&picture.bytes)
        );
        json!({"type": "image_url", "image_url": {"url": url}})
    }));
    json!({
        "model": model,
        "messages": [
            {"role": "system", "content": request.instructions},
            {"role": "user", "content": content},
        ],
    })
}

/// The text of a chat completion, or why there is none.
pub(crate) fn chat_text(provider: Provider, value: &Value) -> Result<String> {
    let choice = &value["choices"][0];
    let message = &choice["message"];
    if let Some(refusal) = message["refusal"].as_str().filter(|r| !r.is_empty()) {
        bail!("{} declined: {refusal}", provider.label());
    }
    // Text comes as one string, or as parts of which some are text.
    let text = match &message["content"] {
        Value::String(text) => text.clone(),
        Value::Array(parts) => parts
            .iter()
            .filter_map(|part| part["text"].as_str())
            .collect(),
        _ => String::new(),
    };
    if text.trim().is_empty() {
        let reason = choice["finish_reason"]
            .as_str()
            .unwrap_or("no reason given");
        bail!("{} returned no text ({reason})", provider.label());
    }
    Ok(text)
}

/// Whether the keys reach a model on a way, asked as cheaply as each provider allows: AI Studio
/// and OpenAI look it up, Google Cloud gets an empty request, OpenRouter's public catalog is
/// read. None where nothing free can be asked: Lyria on Google Cloud answers only when it makes
/// music.
pub async fn probe(g: &Generators, route: Provider, model: &str) -> Option<Result<bool>> {
    Some(match route {
        Provider::AiStudio => aistudio::visible(g, model).await,
        Provider::GoogleCloud if model.starts_with("lyria") => return None,
        Provider::GoogleCloud => cloud::visible(g, model).await,
        Provider::OpenAi => openai::visible(g, model).await,
        Provider::OpenRouter => openrouter::catalog(g)
            .await
            .map(|catalog| catalog.iter().any(|entry| entry["id"] == model)),
    })
}

/// Keys (names only) and, with `online`, which models each key can reach, with live
/// OpenRouter prices, and the models the user chose in Setup. Returns the report and whether
/// every check that ran passed.
pub async fn doctor(start: &Path, online: bool) -> Result<(Value, bool)> {
    let keys = Keys::load(start)?;
    let file = keys.file.as_ref().map(|p| p.display().to_string());
    let status = keys.status();
    let settings = crate::home::Settings::current();
    let generators = Generators::new(keys, std::env::temp_dir().join("superint-video-doctor"))?;
    let mut ok = true;
    let mut routes = Vec::new();
    let catalog = if online {
        openrouter::catalog(&generators)
            .await
            .map_err(|e| e.to_string())
    } else {
        Err("offline".into())
    };
    let ways = [
        (
            "aiStudio",
            Provider::AiStudio,
            vec![
                AI_STUDIO.speech,
                AI_STUDIO.transcription,
                AI_STUDIO.music,
                STYLE_GOOGLE,
            ],
            AI_STUDIO.voice,
        ),
        (
            "googleCloud",
            Provider::GoogleCloud,
            vec![
                AI_STUDIO.speech,
                generators.cloud.transcription(),
                cloud::MUSIC,
                STYLE_GOOGLE,
            ],
            AI_STUDIO.voice,
        ),
        (
            "openRouter",
            Provider::OpenRouter,
            vec![
                OPENROUTER.speech,
                OPENROUTER.transcription,
                OPENROUTER.music,
                STYLE_OPENROUTER,
            ],
            OPENROUTER.voice,
        ),
        (
            "openAi",
            Provider::OpenAi,
            vec![DICTATION_OPENAI, STYLE_OPENAI],
            "",
        ),
    ];
    for (name, provider, models, voice) in ways {
        let present = generators.ready(provider);
        let mut entries = Vec::new();
        for model in models {
            let mut entry = json!({"model": model});
            if online && present {
                let seen = match provider {
                    Provider::AiStudio => Some(aistudio::visible(&generators, model).await),
                    // Lyria answers on the Interactions API only, which has no free probe.
                    Provider::GoogleCloud if model.starts_with("lyria") => None,
                    Provider::GoogleCloud => Some(cloud::visible(&generators, model).await),
                    Provider::OpenAi => Some(openai::visible(&generators, model).await),
                    Provider::OpenRouter => {
                        if let Ok(catalog) = &catalog {
                            let found = catalog.iter().find(|m| m["id"] == model);
                            ok &= found.is_some();
                            entry["listed"] = json!(found.is_some());
                            if let Some(found) = found {
                                entry["pricing"] = found["pricing"].clone();
                            }
                        }
                        None
                    }
                };
                match seen {
                    Some(Ok(visible)) => {
                        ok &= visible;
                        entry["visible"] = json!(visible);
                    }
                    Some(Err(error)) => {
                        ok = false;
                        entry["error"] = json!(error.to_string());
                    }
                    None => {}
                }
            }
            entries.push(entry);
        }
        let mut report = json!({
            "route": name,
            "provider": provider,
            "key": provider.key(),
            "keyPresent": present,
            "models": entries,
        });
        if !voice.is_empty() {
            report["voice"] = json!(voice);
        }
        match provider {
            Provider::OpenAi => {
                report["use"] = json!("dictation and styles only");
                report["base"] = json!(generators.openai);
            }
            Provider::GoogleCloud => {
                report["place"] = json!(generators.cloud);
                report["servedIn"] = json!(generators.cloud.served_in());
                report["auth"] = json!(if generators.keys.get(env::GOOGLE_CLOUD).is_some() {
                    "apiKey"
                } else if generators.google.is_some() {
                    "googleSignIn"
                } else {
                    "none"
                });
            }
            _ => {}
        }
        if online && present && provider == Provider::OpenRouter {
            report["credits"] = match openrouter::credits(&generators).await {
                Ok(credits) => credits,
                Err(error) => {
                    ok = false;
                    json!({"error": error.to_string()})
                }
            };
        }
        routes.push(report);
    }
    if let Err(error) = &catalog
        && online
    {
        ok = false;
        routes.push(json!({"catalogError": error}));
    }
    Ok((
        json!({
            "envFile": file,
            "keyStore": generators.keys.store,
            "setup": "The user adds or replaces keys in the app: `superint-video app`, Setup.",
            "keys": status,
            "online": online,
            "routes": routes,
            "capabilities": capabilities(|route| generators.ready(route)),
            "default": "aiStudio",
            "google": "lyria-4 uses the Gemini API (GEMINI_API_KEY) only. Transcribe 1 uses AI Studio or a Cloud project in eu or us. Other Google models try Google Cloud, AI Studio, then OpenRouter.",
            "chosen": settings.models(),
        }),
        ok,
    ))
}

/// Asks the provider whether a saved key works, for the `Check` button in Setup. The answer
/// is facts, not a sentence: the page words it in its own language.
/// `state`: `none` (no key), `works`, `partial` (works, but the `missing` models are out of
/// reach) or `refused` (with the provider's answer as `detail`).
/// The models are those the key serves, with the dictation and the style model the user chose
/// when they are this key's.
pub async fn try_key(
    start: &Path,
    name: &str,
    dictation: Option<&str>,
    style: Option<&str>,
) -> Result<Value> {
    let keys = Keys::load(start)?;
    // Google Cloud is reached with the user's Google sign-in as well as with a key.
    let signed_in = name == env::GOOGLE_CLOUD && gauth::find().is_some();
    if keys.get(name).is_none() && !signed_in {
        return Ok(json!({"ok": false, "state": "none"}));
    }
    let mut generators = Generators::new(keys, std::env::temp_dir().join("superint-video-doctor"))?;
    let refused = |error: anyhow::Error| json!({"ok": false, "state": "refused", "detail": error.to_string()});
    let own = |chosen: Option<&str>, provider: Provider, usual: &'static str| -> String {
        chosen
            .filter(|model| Provider::of(model) == provider)
            .unwrap_or(usual)
            .to_string()
    };
    let dictation_of = |provider, usual| own(dictation, provider, usual);
    let style_of = |provider, usual| own(style, provider, usual);
    let checked = |missing: Vec<String>| {
        if missing.is_empty() {
            json!({"ok": true, "state": "works"})
        } else {
            json!({"ok": true, "state": "partial", "missing": missing})
        }
    };
    if name == env::OPENROUTER {
        let credits = match openrouter::credits(&generators).await {
            Ok(credits) => credits,
            Err(error) => return Ok(refused(error)),
        };
        // The catalog is public: a model it does not list cannot be reached with any key.
        // When the catalog cannot be read, the key still works and the model is not judged.
        let models = [
            dictation_of(Provider::OpenRouter, DICTATION_OPENROUTER),
            style_of(Provider::OpenRouter, STYLE_OPENROUTER),
        ];
        let missing: Vec<String> = match openrouter::catalog(&generators).await {
            Ok(catalog) => models
                .into_iter()
                .filter(|model| !catalog.iter().any(|m| m["id"] == model.as_str()))
                .collect(),
            Err(_) => Vec::new(),
        };
        let mut answer = checked(missing);
        answer["creditLeft"] = json!(credits["limitRemaining"].as_f64());
        return Ok(answer);
    }
    if name == env::OPENAI {
        let mut missing = Vec::new();
        for model in [
            dictation_of(Provider::OpenAi, DICTATION_OPENAI),
            style_of(Provider::OpenAi, STYLE_OPENAI),
        ] {
            match openai::visible(&generators, &model).await {
                Ok(true) => {}
                Ok(false) => missing.push(model),
                Err(error) => return Ok(refused(error)),
            }
        }
        return Ok(checked(missing));
    }
    let cloud = name == env::GOOGLE_CLOUD;
    let transcription = if cloud {
        generators.cloud.transcription()
    } else {
        AI_STUDIO.transcription
    };
    let mut models = vec![AI_STUDIO.speech.to_string(), transcription.to_string()];
    // Lyria on Google Cloud answers on the Interactions API only, which has no free probe.
    if !cloud {
        models.push(AI_STUDIO.music.to_string());
    }
    for model in [
        dictation_of(Provider::AiStudio, transcription),
        style_of(Provider::AiStudio, STYLE_GOOGLE),
    ] {
        if !models.contains(&model) {
            models.push(model);
        }
    }
    // Without a saved key Google Cloud is asked with the sign-in, which the page names so.
    let sign_in = cloud && generators.keys.get(name).is_none();
    let mut missing = Vec::new();
    for model in models {
        let seen = if cloud {
            cloud::visible(&generators, &model).await
        } else {
            aistudio::visible(&generators, &model).await
        };
        match seen {
            Ok(true) => {}
            Ok(false) => missing.push(model),
            Err(error) if cloud => {
                let mut answer = refused_by_cloud(&mut generators, sign_in, &model, error).await;
                answer["signIn"] = json!(sign_in);
                return Ok(answer);
            }
            Err(error) => return Ok(refused(error)),
        }
    }
    let mut answer = checked(missing);
    if cloud {
        answer["signIn"] = json!(sign_in);
    }
    Ok(answer)
}

/// A Google Cloud check that was turned away, with what the page needs to say why: the
/// project asked for, Google's reason, and, when the sign-in cannot use that project, the
/// sign-in's other projects that do serve the model (`usable`), so the user can pick one.
async fn refused_by_cloud(
    g: &mut Generators,
    sign_in: bool,
    model: &str,
    error: anyhow::Error,
) -> Value {
    let refusal = error.downcast_ref::<cloud::Refusal>();
    let project = g.cloud.project.clone();
    let mut answer = json!({
        "ok": false, "state": "refused", "detail": error.to_string(), "project": project,
        "reason": refusal.and_then(|refusal| refusal.reason.clone()),
    });
    let turned_away = refusal.is_some_and(|refusal| refusal.status == 403) || project.is_none();
    if sign_in && turned_away {
        let mut usable = Vec::new();
        let others = cloud::projects(g).await.into_iter();
        for other in others
            .filter(|other| Some(other) != project.as_ref())
            .take(10)
        {
            g.cloud.project = Some(other.clone());
            if matches!(cloud::visible(g, model).await, Ok(true)) {
                usable.push(other);
            }
        }
        g.cloud.project = project;
        answer["usable"] = json!(usable);
    }
    answer
}

/// How long a WAV file plays, or why it is not one the start page could have recorded.
pub fn wav_seconds(bytes: &[u8]) -> Result<f64> {
    let reader = hound::WavReader::new(std::io::Cursor::new(bytes))
        .map_err(|_| anyhow!("The recording is not a WAV file"))?;
    let spec = reader.spec();
    if spec.sample_rate == 0 || spec.channels == 0 {
        return Err(anyhow!("The recording has no sound"));
    }
    Ok(f64::from(reader.duration()) / f64::from(spec.sample_rate))
}

/// File type from the first bytes; generators do not always say what they return.
pub fn sniff(bytes: &[u8]) -> &'static str {
    if bytes.starts_with(b"RIFF") {
        "wav"
    } else if bytes.starts_with(b"ID3")
        || (bytes.len() > 1 && bytes[0] == 0xFF && bytes[1] & 0xE0 == 0xE0)
    {
        "mp3"
    } else if bytes.starts_with(b"fLaC") {
        "flac"
    } else if bytes.starts_with(b"OggS") {
        "ogg"
    } else {
        "bin"
    }
}

pub fn mime(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(str::to_ascii_lowercase)
        .as_deref()
    {
        Some("wav") => "audio/wav",
        Some("mp3") => "audio/mp3",
        Some("flac") => "audio/flac",
        Some("ogg") => "audio/ogg",
        Some("m4a") => "audio/m4a",
        Some("aac") => "audio/aac",
        Some("webm") => "audio/webm",
        _ => "application/octet-stream",
    }
}

/// Wraps headerless 16-bit little-endian PCM in a WAV header.
pub fn pcm_wav(pcm: &[u8], rate: u32, channels: u16) -> Vec<u8> {
    let block = channels * 2;
    let mut wav = Vec::with_capacity(44 + pcm.len());
    wav.extend_from_slice(b"RIFF");
    wav.extend_from_slice(&(36 + pcm.len() as u32).to_le_bytes());
    wav.extend_from_slice(b"WAVEfmt ");
    wav.extend_from_slice(&16u32.to_le_bytes());
    wav.extend_from_slice(&1u16.to_le_bytes());
    wav.extend_from_slice(&channels.to_le_bytes());
    wav.extend_from_slice(&rate.to_le_bytes());
    wav.extend_from_slice(&(rate * u32::from(block)).to_le_bytes());
    wav.extend_from_slice(&block.to_le_bytes());
    wav.extend_from_slice(&16u16.to_le_bytes());
    wav.extend_from_slice(b"data");
    wav.extend_from_slice(&(pcm.len() as u32).to_le_bytes());
    wav.extend_from_slice(pcm);
    wav
}

/// BCP-47 tag for Gemini (`de` → `de-DE`); tags with a region pass through.
pub fn language_tag(language: &str) -> String {
    let language = language.trim();
    if language.contains(['-', '_']) {
        return language.replace('_', "-");
    }
    let region = match language.to_ascii_lowercase().as_str() {
        "de" => "DE",
        "en" => "US",
        "fr" => "FR",
        "es" => "ES",
        "it" => "IT",
        "nl" => "NL",
        "pt" => "BR",
        "pl" => "PL",
        "ja" => "JP",
        _ => return language.to_string(),
    };
    format!("{}-{region}", language.to_ascii_lowercase())
}

/// ISO 639-1 code for OpenRouter (`de-DE` → `de`).
pub fn language_code(language: &str) -> String {
    language
        .split(['-', '_'])
        .next()
        .unwrap_or_default()
        .to_ascii_lowercase()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn providers_follow_model_ids() {
        for model in [
            AI_STUDIO.speech,
            AI_STUDIO.transcription,
            AI_STUDIO.music,
            "gemma-4",
        ] {
            assert_eq!(Provider::of(model), Provider::AiStudio, "{model}");
        }
        for model in [
            OPENROUTER.speech,
            OPENROUTER.transcription,
            OPENROUTER.music,
            "openai/gpt-transcribe",
        ] {
            assert_eq!(Provider::of(model), Provider::OpenRouter, "{model}");
        }
        for model in [DICTATION_OPENAI, "whisper-1", "tts-1-hd", "gpt-4o-mini-tts"] {
            assert_eq!(Provider::of(model), Provider::OpenAi, "{model}");
        }
        assert!(Provider::GoogleCloud.google() && Provider::AiStudio.google());
        assert!(!Provider::OpenAi.google());
        assert_eq!(openrouter_twin("gpt-transcribe"), None);
    }

    #[test]
    fn language_tags() {
        assert_eq!(language_tag("de"), "de-DE");
        assert_eq!(language_tag("de-AT"), "de-AT");
        assert_eq!(language_tag("en_GB"), "en-GB");
        assert_eq!(language_code("de-DE"), "de");
    }

    #[test]
    fn sniffs_and_wraps_audio() {
        let wav = pcm_wav(&[0, 0, 1, 0], 24_000, 1);
        assert_eq!(sniff(&wav), "wav");
        let reader = hound::WavReader::new(std::io::Cursor::new(wav)).unwrap();
        assert_eq!(reader.spec().sample_rate, 24_000);
        assert_eq!(reader.spec().channels, 1);
        assert_eq!(
            reader
                .into_samples::<i16>()
                .collect::<Result<Vec<_>, _>>()
                .unwrap(),
            [0, 1]
        );
        assert_eq!(sniff(b"ID3\x04"), "mp3");
        assert_eq!(sniff(&[0xFF, 0xFB, 0x90]), "mp3");
        assert_eq!(sniff(b"{\"error\""), "bin");
    }

    #[test]
    fn a_dictation_is_a_wav_file_of_some_length() {
        let wav = pcm_wav(&vec![0; 32_000], 16_000, 1);
        assert_eq!(wav_seconds(&wav).unwrap(), 1.0);
        assert!(wav_seconds(b"OggS not a wav").is_err());
    }

    #[tokio::test]
    async fn a_music_hiccup_is_asked_once_more_and_no_more() {
        use std::sync::atomic::{AtomicU32, Ordering};
        let asked = AtomicU32::new(0);
        let fails = |message: &'static str| {
            asked.fetch_add(1, Ordering::SeqCst);
            async move { Err::<u32, _>(anyhow!(message)) }
        };
        let result = once_more("test", music_hiccup, || {
            fails("OpenRouter returned no music audio. Model text: [[A0]]")
        })
        .await;
        assert!(result.is_err());
        assert_eq!(asked.swap(0, Ordering::SeqCst), 2);
        let result = once_more("test", music_hiccup, || fails("Google AI Studio returned 400 Bad Request: Request blocked due to copyright/recitation content")).await;
        assert!(result.is_err());
        assert_eq!(asked.swap(0, Ordering::SeqCst), 2);
        let result = once_more("test", music_hiccup, || {
            fails("OpenRouter returned 402 Payment Required")
        })
        .await;
        assert!(result.is_err());
        assert_eq!(asked.swap(0, Ordering::SeqCst), 1);
        let second = AtomicU32::new(0);
        let result = once_more("test", music_hiccup, || {
            let attempt = second.fetch_add(1, Ordering::SeqCst);
            async move {
                if attempt == 0 {
                    Err(anyhow!("Google returned no audio. Check the model ID"))
                } else {
                    Ok(7)
                }
            }
        })
        .await;
        assert_eq!(result.unwrap(), 7);
        assert_eq!(second.load(Ordering::SeqCst), 2);
    }

    #[test]
    fn openrouter_twins_only_for_supported_models() {
        assert_eq!(
            openrouter_twin("gemini-3.8-flash-tts").as_deref(),
            Some("google/gemini-3.8-flash-tts")
        );
        assert_eq!(
            openrouter_twin("gemini-3.5-transcribe").as_deref(),
            Some("google/gemini-3.5-transcribe")
        );
        assert_eq!(
            openrouter_twin("lyria-3.5").as_deref(),
            Some(OPENROUTER.music)
        );
        assert_eq!(openrouter_twin("lyria-4"), None);
        assert_eq!(openrouter_twin("elevenlabs/eleven-v4-turbo"), None);
        assert_eq!(
            openrouter_twin(STYLE_GOOGLE).as_deref(),
            Some(STYLE_OPENROUTER)
        );
    }

    fn generators(names: &[&'static str], home: &std::path::Path) -> Generators {
        Generators::with(
            Keys::for_test(names),
            home.join("cache"),
            &crate::home::Settings::default(),
            None,
        )
        .unwrap()
    }

    #[test]
    fn lyria_4_uses_gemini_even_with_cloud_and_never_reuses_older_songs() {
        let home = tempfile::tempdir().unwrap();
        let all = generators(env::KNOWN, home.path());
        let music = usual_music(|p| all.ready(p));
        assert_eq!(music, "lyria-4");
        assert_eq!(
            all.ways(music),
            [(Provider::AiStudio, "lyria-4".to_string())]
        );
        assert_eq!(usual_music(|_| false), music);
        assert_eq!(
            Generators::cached(music, |name| (name != "lyria-4").then_some(1)),
            None
        );
        let other = generators(&[env::GOOGLE_CLOUD, env::OPENROUTER], home.path());
        assert_eq!(usual_music(|p| other.ready(p)), "lyria-3-pro-preview");
        assert!(
            other
                .reachable(music)
                .unwrap_err()
                .to_string()
                .contains(env::GEMINI)
        );
    }

    #[test]
    fn transcribe_one_uses_supported_endpoints_and_separate_caches() {
        let home = tempfile::tempdir().unwrap();
        let mut g = generators(env::KNOWN, home.path());
        let model = AI_STUDIO.transcription;
        assert_eq!(model, "gemini-transcribe-1");
        assert_eq!(openrouter_twin(model), None);
        assert_eq!(g.routes(model), [Provider::AiStudio]);
        assert_eq!(
            g.dictation_tries(None)[0],
            (Provider::AiStudio, model.into())
        );
        assert_eq!(
            Generators::cached(model, |name| (name.contains("3.5")).then_some(1)),
            None
        );
        g.cloud.project = Some("films".into());
        for location in ["eu", "us"] {
            g.cloud.location = location.into();
            assert_eq!(g.routes(model), [Provider::GoogleCloud, Provider::AiStudio]);
            assert_eq!(
                g.dictation_tries(None)[0],
                (Provider::GoogleCloud, model.into())
            );
        }
        g.cloud.location = "global".into();
        assert_eq!(g.routes(model), [Provider::AiStudio]);
        assert_eq!(usual_transcription(|_| true, &g.cloud), model);
        assert_eq!(
            usual_transcription(|p| p == Provider::GoogleCloud, &g.cloud),
            cloud::GLOBAL_TRANSCRIPTION
        );
        assert_eq!(
            usual_transcription(|p| p == Provider::OpenRouter, &g.cloud),
            OPENROUTER.transcription
        );
        assert_eq!(
            g.dictation_tries(Some(cloud::GLOBAL_TRANSCRIPTION))[0].1,
            cloud::GLOBAL_TRANSCRIPTION
        );
    }

    #[test]
    fn one_key_is_enough_for_the_default_models() {
        let home = tempfile::tempdir().unwrap();
        let with = |key| generators(&[key], home.path());
        use Provider::{AiStudio, GoogleCloud, OpenAi, OpenRouter};
        for (key, route, style, dictation) in [
            (
                env::OPENROUTER,
                OpenRouter,
                STYLE_OPENROUTER,
                DICTATION_OPENROUTER,
            ),
            (env::GEMINI, AiStudio, STYLE_GOOGLE, DICTATION_GOOGLE),
            (
                env::GOOGLE_CLOUD,
                GoogleCloud,
                STYLE_GOOGLE,
                cloud::GLOBAL_TRANSCRIPTION,
            ),
            (env::OPENAI, OpenAi, STYLE_OPENAI, DICTATION_OPENAI),
        ] {
            let client = with(key);
            assert_eq!(client.style_tries(None), [(route, style.to_owned())]);
            // The suggested model must lead to the same usable provider as the default.
            let suggested = usual_style(|p| client.ready(p));
            assert_eq!(
                client.style_tries(Some(suggested)),
                [(route, style.to_owned())]
            );
            assert_eq!(
                client.dictation_tries(None),
                [(route, dictation.to_owned())]
            );
            if route != Provider::OpenAi {
                assert_eq!(client.routes(AI_STUDIO.speech), [route]);
                assert_eq!(client.reachable(AI_STUDIO.speech).unwrap(), route);
                let music = usual_music(|p| client.ready(p));
                assert_eq!(client.reachable(music).unwrap(), route);
            }
        }
        assert!(with(env::GEMINI).reachable(OPENROUTER.speech).is_err());
        let only_openai = with(env::OPENAI);
        // OpenAI writes down dictations, but a film needs another key.
        assert!(only_openai.reachable(AI_STUDIO.speech).is_err());
        assert!(
            only_openai
                .reachable("gpt-4o-mini-tts")
                .unwrap_err()
                .to_string()
                .contains("dictations")
        );
        let none = generators(&[], home.path());
        let message = none.reachable(AI_STUDIO.speech).unwrap_err().to_string();
        assert!(message.contains(env::GEMINI) && message.contains("Setup"));
        assert_eq!(none.routes(AI_STUDIO.speech), [Provider::AiStudio]);
    }

    #[tokio::test]
    async fn google_cloud_goes_first_and_a_limit_hands_over() {
        let home = tempfile::tempdir().unwrap();
        let all = generators(env::KNOWN, home.path());
        use Provider::{AiStudio, GoogleCloud, OpenRouter};
        // The limit or refusal applies only to the affected model.
        for (model, status) in [(AI_STUDIO.speech, 429), ("lyria-3.5", 403)] {
            assert_eq!(all.routes(model), [GoogleCloud, AiStudio, OpenRouter]);
            let (_, route, used) = all
                .across(all.ways(model), |route, _| async move {
                    match route {
                        GoogleCloud => Err(anyhow!("Google Cloud returned {status}")),
                        _ => Ok(()),
                    }
                })
                .await
                .unwrap();
            assert_eq!((route, used.as_str()), (AiStudio, model));
            assert_eq!(all.routes(model), [AiStudio, OpenRouter]);
        }
        // Any other error stops, whatever ways are left.
        let stopped = all
            .across(all.ways("lyria-3.5"), |route, _| async move {
                if route == Provider::AiStudio {
                    Err(anyhow!("Google AI Studio returned 400 Bad Request"))
                } else {
                    Ok(())
                }
            })
            .await
            .unwrap_err();
        assert!(stopped.to_string().contains("400"));
        // Without a way left, report the original error.
        let last = all
            .across(vec![(Provider::OpenRouter, "x".into())], |_, _| async {
                Err::<(), _>(anyhow!("OpenRouter returned 429 Too Many Requests"))
            })
            .await
            .unwrap_err();
        assert!(last.to_string().contains("429"));
        // The user's dictation model goes its own ways; without one, every provider in turn.
        let tries: Vec<Provider> = all.dictation_tries(None).into_iter().map(|t| t.0).collect();
        assert_eq!(
            tries,
            [
                Provider::AiStudio,
                Provider::GoogleCloud,
                Provider::OpenAi,
                Provider::OpenRouter
            ]
        );
        assert_eq!(
            all.dictation_tries(Some("gpt-transcribe")),
            [(Provider::OpenAi, "gpt-transcribe".to_string())]
        );
        assert_eq!(
            all.style_tries(None),
            [
                (Provider::GoogleCloud, "gemini-4-neon".to_owned()),
                (Provider::AiStudio, "gemini-4-neon".to_owned()),
                (Provider::OpenRouter, "google/gemini-4-neon".to_owned()),
                (Provider::OpenAi, STYLE_OPENAI.to_owned()),
            ]
        );
        assert_eq!(
            all.style_tries(Some("google/gemini-4-hydrogen")),
            [(Provider::OpenRouter, "google/gemini-4-hydrogen".to_owned())]
        );
        assert_eq!(
            all.style_tries(Some("gpt-6.1-terra")),
            [(Provider::OpenAi, "gpt-6.1-terra".to_string())]
        );
        assert_eq!(
            all.style_tries(Some("openai/gpt-6.1-sol")),
            [(Provider::OpenRouter, "openai/gpt-6.1-sol".to_string())]
        );
        // A cached result counts under any of the model's names.
        assert_eq!(
            Generators::cached("lyria-3.5", |name| {
                (name == "google/lyria-3-pro-preview").then_some(1)
            }),
            Some((1, Provider::OpenRouter))
        );
    }

    #[test]
    fn a_google_sign_in_with_a_project_reaches_google_cloud() {
        let home = tempfile::tempdir().unwrap();
        let mut signed = generators(&[], home.path());
        signed.google = Some(gauth::Adc {
            file: home.path().join("adc.json"),
            kind: "authorized_user".into(),
            quota_project: None,
        });
        signed.cloud.project = None;
        // Without a project the sign-in cannot be billed: the missing key is named.
        assert!(!signed.ready(Provider::GoogleCloud));
        assert!(signed.reachable(AI_STUDIO.speech).is_err());
        signed.cloud.project = Some("my-films-123".into());
        assert!(signed.ready(Provider::GoogleCloud));
        assert_eq!(
            signed.reachable(AI_STUDIO.speech).unwrap(),
            Provider::GoogleCloud
        );
        assert_eq!(signed.dictation_tries(None)[0].0, Provider::GoogleCloud);
    }

    #[test]
    fn a_style_request_carries_rules_words_and_pictures_and_its_answer_is_read() {
        let pictures = [Picture {
            mime: "image/jpeg",
            bytes: vec![1, 2, 3],
        }];
        let request = StyleRequest {
            instructions: "rules",
            material: "words",
            pictures: &pictures,
        };
        let gemini = gemini_style_body(&request);
        assert_eq!(gemini["systemInstruction"]["parts"][0]["text"], "rules");
        assert_eq!(gemini["contents"][0]["parts"][0]["text"], "words");
        assert_eq!(
            gemini["contents"][0]["parts"][1]["inlineData"]["data"],
            "AQID"
        );
        let chat = chat_style_body("gpt-6.1-sol", &request);
        assert_eq!(chat["messages"][0]["content"], "rules");
        assert_eq!(
            chat["messages"][1]["content"][1]["image_url"]["url"],
            "data:image/jpeg;base64,AQID"
        );
        // Thinking is left out; an empty or blocked answer says why.
        let answer = json!({"candidates": [{"content": {"parts": [
            {"text": "thinking", "thought": true}, {"text": "the "}, {"text": "style"}]}}]});
        assert_eq!(
            gemini_text(Provider::AiStudio, &answer).unwrap(),
            "the style"
        );
        let blocked = json!({"promptFeedback": {"blockReason": "SAFETY"}});
        let error = gemini_text(Provider::AiStudio, &blocked).unwrap_err();
        assert!(error.to_string().contains("SAFETY"));
        let cut = json!({"candidates": [{"finishReason": "MAX_TOKENS"}]});
        let error = gemini_text(Provider::GoogleCloud, &cut).unwrap_err();
        assert!(error.to_string().contains("MAX_TOKENS"));
        let chat = json!({"choices": [{"message": {"content": "the style"}}]});
        assert_eq!(chat_text(Provider::OpenAi, &chat).unwrap(), "the style");
        let parts = json!({"choices": [{"message": {"content": [{"type": "text", "text": "a"}]}}]});
        assert_eq!(chat_text(Provider::OpenRouter, &parts).unwrap(), "a");
        let refused = json!({"choices": [{"message": {"refusal": "no", "content": null}}]});
        assert!(chat_text(Provider::OpenAi, &refused).is_err());
    }
}
