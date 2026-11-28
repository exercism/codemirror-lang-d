// The parts of Phobos, D's standard library, that Exercism solutions use most.
// Each module lists the functions, types and constants it offers.

export interface ModuleMembers {
  functions: string[];
  types?: string[];
  constants?: string[];
}

export const modules: { [name: string]: ModuleMembers } = {
  "std.stdio": {
    functions: ["writeln", "writefln", "write", "writef", "readln", "readf"],
    types: ["File"],
    constants: ["stdin", "stdout", "stderr"],
  },
  "std.algorithm": {
    functions: [
      "map", "filter", "reduce", "fold", "sum", "each", "sort", "canFind", "count",
      "countUntil", "find", "all", "any", "min", "max", "minElement", "maxElement",
      "reverse", "uniq", "group", "joiner", "splitter", "startsWith", "endsWith",
      "among", "chunkBy", "cmp", "equal", "until", "remove", "schwartzSort",
      "topN", "setDifference", "permutations", "cartesianProduct", "swap", "copy",
      "fill", "levenshteinDistance", "commonPrefix", "isSorted", "partition",
      "minIndex", "maxIndex", "findSplit", "skipOver", "stripLeft", "stripRight",
    ],
  },
  "std.range": {
    functions: [
      "iota", "retro", "take", "takeExactly", "drop", "dropExactly", "chain", "zip",
      "enumerate", "chunks", "cycle", "repeat", "stride", "walkLength", "lockstep",
      "only", "tee", "transposed", "slide", "front", "back", "popFront", "popBack",
      "empty", "save", "generate", "recurrence", "sequence", "roundRobin", "evenChunks",
    ],
  },
  "std.string": {
    functions: [
      "strip", "stripLeft", "stripRight", "split", "join", "toUpper", "toLower",
      "format", "indexOf", "lastIndexOf", "replace", "startsWith", "endsWith",
      "capitalize", "splitLines", "lineSplitter", "chomp", "chop", "rightJustify",
      "leftJustify", "center", "translate", "representation", "isNumeric", "succ",
      "tr", "wrap", "squeeze", "count", "toStringz", "fromStringz", "soundex",
    ],
  },
  "std.conv": {
    functions: ["to", "text", "parse", "octal", "wtext", "dtext", "emplace"],
    types: ["ConvException"],
  },
  "std.array": {
    functions: ["array", "split", "join", "replicate", "appender", "assocArray", "replace", "insertInPlace", "byPair", "staticArray"],
    types: ["Appender"],
  },
  "std.math": {
    functions: ["abs", "sqrt", "pow", "floor", "ceil", "round", "trunc", "isNaN", "log", "log2", "log10", "exp", "sin", "cos", "tan", "atan2", "hypot", "isClose", "quantize"],
    constants: ["PI", "E"],
  },
  "std.ascii": {
    functions: ["isDigit", "isAlpha", "isAlphaNum", "isUpper", "isLower", "isWhite", "isPunctuation", "toUpper", "toLower", "isHexDigit"],
    constants: ["letters", "digits", "lowercase", "uppercase", "whitespace"],
  },
  "std.uni": {
    functions: ["isUpper", "isLower", "isAlpha", "isWhite", "isNumber", "isPunctuation", "toUpper", "toLower", "asLowerCase", "asUpperCase", "byGrapheme"],
  },
  "std.typecons": {
    functions: ["tuple", "nullable", "scoped", "refCounted"],
    types: ["Tuple", "Nullable", "Flag", "Yes", "No", "Typedef"],
  },
  "std.exception": {
    functions: ["enforce", "assertThrown", "assertNotThrown", "collectException", "ifThrown"],
  },
  "std.format": {
    functions: ["format", "formattedWrite", "sformat"],
  },
  "std.utf": {
    functions: ["byChar", "byWchar", "byDchar", "toUTF8", "toUTF32", "decode", "validate"],
  },
  "std.traits": {
    functions: ["isNumeric", "isIntegral", "isFloatingPoint", "isSomeString", "isArray", "ReturnType", "Parameters", "Unqual"],
  },
  "std.random": {
    functions: ["uniform", "randomShuffle", "randomSample", "choice", "unpredictableSeed"],
    types: ["Random", "Mt19937"],
  },
  "std.datetime": {
    functions: ["dur", "seconds", "minutes", "hours", "days"],
    types: ["Date", "DateTime", "SysTime", "Duration", "TimeOfDay", "Month", "DayOfWeek", "Clock"],
  },
  "std.regex": {
    functions: ["regex", "ctRegex", "match", "matchAll", "matchFirst", "replaceAll", "replaceFirst"],
  },
  "std.bigint": {
    functions: [],
    types: ["BigInt"],
  },
  "std.container": {
    functions: ["redBlackTree", "make"],
    types: ["Array", "DList", "SList", "RedBlackTree", "BinaryHeap"],
  },
  "std.numeric": {
    functions: ["gcd", "lcm"],
  },
};

/// The packages whose parts are modules of their own, as in
/// `std.algorithm.searching`. An import of a part offers the names of the
/// whole package.
export const submodules: { [name: string]: string[] } = {
  "std.algorithm": ["comparison", "iteration", "mutation", "searching", "setops", "sorting"],
  "std.range": ["interfaces", "primitives"],
  "std.container": ["array", "binaryheap", "dlist", "rbtree", "slist"],
  "std.datetime": ["date", "interval", "stopwatch", "systime", "timezone"],
};

/// The names every D module can use without an import.
export const builtinTypes = [
  "string", "wstring", "dstring", "size_t", "ptrdiff_t", "Object", "Exception", "Error", "Throwable",
];

/// The properties that every value, array or associative array has.
export const properties = [
  "length", "dup", "idup", "ptr", "init", "sizeof", "stringof", "mangleof", "alignof",
  "max", "min", "nan", "infinity", "epsilon", "keys", "values", "byKey", "byValue",
  "byKeyValue", "get", "remove", "require", "update", "clear", "rehash", "tupleof",
  "toString", "opEquals", "opCmp",
];
