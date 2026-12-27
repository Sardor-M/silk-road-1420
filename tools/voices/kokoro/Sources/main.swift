// Says English lines with Kokoro 82M. Reads "voice<tab>speed<tab>file<tab>text" from standard input and answers with the file.
//   swift run -c release kokoro [folder of the model]      without a folder, the model is fetched into ~/.cache/fluidaudio
import FluidAudio
import Foundation

/// Names that no English dictionary knows, in the phonetic letters of Kokoro.
let names = [
    "Assalomu": "ˌɑsəlˈɑmu", "alaykum": "əlˈIkʊm", "Vaalaykum": "wˌɑəlˈIkʊm", "assalom": "ˌɑsəlˈɑm", "Barakalla": "bˌɑɹəkəlˈɑ",
    "Ulugh": "ˈulug", "Beg": "bˈɛɡ",
]
let folder = CommandLine.arguments.dropFirst().first.map { URL(fileURLWithPath: $0) }
let kokoro = KokoroAneManager(directory: folder)
await kokoro.setEnglishCustomLexicon(names)
try await kokoro.initialize()
while let line = readLine() {
    let parts = line.split(separator: "\t", maxSplits: 3).map(String.init)
    let sound = try await kokoro.synthesize(text: parts[3], voice: parts[0], speed: Float(parts[1]) ?? 1)
    try sound.write(to: URL(fileURLWithPath: parts[2]))
    print(parts[2])
    fflush(stdout)
}
