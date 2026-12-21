//! Reads the constants in `src/data/*.ts` without running TypeScript. It
//! understands the literal subset those files use: numbers, strings, arrays,
//! objects, spreads, member and index access, `as const`/`satisfies`
//! suffixes, zero-argument calls of local functions made of `const`s and a
//! `return`, and other calls kept as `Value::Call` for the caller to read.
//! Anything else is an error, never a guess.

use std::collections::HashMap;

#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Value {
    Num(f64),
    Str(String),
    Bool(bool),
    Null,
    Arr(Vec<Value>),
    Obj(Vec<(String, Value)>),
    Call(String, Vec<Value>),
}

impl Value {
    pub fn get(&self, key: &str) -> Option<&Value> {
        match self {
            Value::Obj(fields) => fields.iter().find(|(k, _)| k == key).map(|(_, v)| v),
            Value::Arr(items) => key.parse::<usize>().ok().and_then(|i| items.get(i)),
            _ => None,
        }
    }
    pub fn str(&self) -> Option<&str> {
        if let Value::Str(s) = self { Some(s) } else { None }
    }
    pub fn num(&self) -> Option<f64> {
        if let Value::Num(n) = self { Some(*n) } else { None }
    }
    pub fn arr(&self) -> Option<&[Value]> {
        if let Value::Arr(items) = self { Some(items) } else { None }
    }
    pub fn obj(&self) -> Option<&[(String, Value)]> {
        if let Value::Obj(fields) = self { Some(fields) } else { None }
    }
}

#[derive(Clone, Debug, PartialEq)]
enum Tok {
    Ident(String),
    Str(String),
    Num(f64),
    Punct(&'static str),
}

const PUNCT: [&str; 22] = [
    "...", "=>", "===", "!==", "==", "&&", "||", "??", "?.", "{", "}", "[", "]", "(", ")", ",", ":", ";", ".", "=", "<", ">",
];

fn tokenize(src: &str) -> Result<Vec<Tok>, String> {
    let chars: Vec<char> = src.chars().collect();
    let mut toks = Vec::new();
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        if c.is_whitespace() {
            i += 1;
        } else if c == '/' && chars.get(i + 1) == Some(&'/') {
            while i < chars.len() && chars[i] != '\n' {
                i += 1;
            }
        } else if c == '/' && chars.get(i + 1) == Some(&'*') {
            i += 2;
            while i + 1 < chars.len() && !(chars[i] == '*' && chars[i + 1] == '/') {
                i += 1;
            }
            i += 2;
        } else if c == '`' {
            // Template literals only appear in helpers we never evaluate; keep
            // them as one opaque token, `${...}` parts included.
            i += 1;
            let mut depth = 0;
            while i < chars.len() && !(chars[i] == '`' && depth == 0) {
                match chars[i] {
                    '\\' => i += 1,
                    '$' if chars.get(i + 1) == Some(&'{') => {
                        depth += 1;
                        i += 1;
                    }
                    '}' if depth > 0 => depth -= 1,
                    _ => {}
                }
                i += 1;
            }
            if i >= chars.len() {
                return Err("unterminated template literal".into());
            }
            i += 1;
            toks.push(Tok::Punct("`"));
        } else if c == '"' || c == '\'' {
            let quote = c;
            let mut s = String::new();
            i += 1;
            while i < chars.len() && chars[i] != quote {
                if chars[i] == '\\' {
                    i += 1;
                    match chars.get(i) {
                        Some('n') => s.push('\n'),
                        Some('t') => s.push('\t'),
                        Some('u') => {
                            let hex: String = chars.get(i + 1..i + 5).ok_or("bad escape")?.iter().collect();
                            let code = u32::from_str_radix(&hex, 16).map_err(|_| "bad \\u escape")?;
                            s.push(char::from_u32(code).ok_or("bad \\u escape")?);
                            i += 4;
                        }
                        Some(&other) => s.push(other),
                        None => return Err("unterminated string".into()),
                    }
                } else {
                    s.push(chars[i]);
                }
                i += 1;
            }
            if i >= chars.len() {
                return Err("unterminated string".into());
            }
            i += 1;
            toks.push(Tok::Str(s));
        } else if c.is_ascii_digit() {
            let start = i;
            while i < chars.len() && (chars[i].is_ascii_digit() || chars[i] == '.' || chars[i] == '_') {
                i += 1;
            }
            let text: String = chars[start..i].iter().filter(|c| **c != '_').collect();
            toks.push(Tok::Num(text.parse().map_err(|_| format!("bad number {text}"))?));
        } else if c.is_alphabetic() || c == '_' || c == '$' {
            let start = i;
            while i < chars.len() && (chars[i].is_alphanumeric() || chars[i] == '_' || chars[i] == '$') {
                i += 1;
            }
            toks.push(Tok::Ident(chars[start..i].iter().collect()));
        } else if let Some(p) = PUNCT.iter().find(|p| chars[i..].starts_with(&p.chars().collect::<Vec<_>>())) {
            i += p.chars().count();
            toks.push(Tok::Punct(p));
        } else {
            // Operators we never evaluate (`|`, `!`, `+`, `%`, ...): kept so
            // skipping stays aligned, rejected if an expression reaches them.
            i += 1;
            toks.push(Tok::Punct("?"));
        }
    }
    Ok(toks)
}

#[derive(Clone)]
struct Function {
    body: (usize, usize),
}

/// A parsed file: top-level constants, read lazily on request.
pub(crate) struct Module {
    toks: Vec<Tok>,
    consts: HashMap<String, (usize, usize)>,
    functions: HashMap<String, Function>,
}

impl Module {
    pub fn parse(src: &str) -> Result<Self, String> {
        let toks = tokenize(src)?;
        let mut module = Module { toks, consts: HashMap::new(), functions: HashMap::new() };
        let (consts, functions) = module.scan(0, module.toks.len());
        module.consts = consts;
        module.functions = functions;
        Ok(module)
    }

    /// The value of top-level `const name`.
    pub fn value(&self, name: &str) -> Result<Value, String> {
        let scope = Scope { module: self, locals: HashMap::new(), parent: None };
        scope.lookup(name)
    }

    /// Declarations at depth 0 of a token range: consts (expression range) and functions.
    #[allow(clippy::type_complexity)]
    fn scan(&self, from: usize, to: usize) -> (HashMap<String, (usize, usize)>, HashMap<String, Function>) {
        let mut consts = HashMap::new();
        let mut functions = HashMap::new();
        let mut i = from;
        let mut depth = 0i32;
        while i < to {
            match &self.toks[i] {
                Tok::Punct("{" | "[" | "(") => depth += 1,
                Tok::Punct("}" | "]" | ")") => depth -= 1,
                Tok::Ident(kw) if depth == 0 && (kw == "const" || kw == "let") => {
                    if let Some(Tok::Ident(name)) = self.toks.get(i + 1) {
                        if let Some(eq) = self.find_at_depth0(i + 2, to, "=") {
                            let end = self.statement_end(eq + 1, to);
                            consts.insert(name.clone(), (eq + 1, end));
                            i = end;
                            continue;
                        }
                    }
                }
                Tok::Ident(kw) if depth == 0 && kw == "function" => {
                    if let (Some(Tok::Ident(name)), Some(open)) = (self.toks.get(i + 1), self.find_at_depth0(i + 2, to, "{")) {
                        let close = self.matching(open);
                        functions.insert(name.clone(), Function { body: (open + 1, close) });
                        i = close + 1;
                        continue;
                    }
                }
                _ => {}
            }
            i += 1;
        }
        (consts, functions)
    }

    /// First `punct` at bracket depth 0 (a `=` that is not `=>`, `==`).
    fn find_at_depth0(&self, from: usize, to: usize, punct: &str) -> Option<usize> {
        let mut depth = 0i32;
        for (i, tok) in self.toks.iter().enumerate().take(to).skip(from) {
            match tok {
                Tok::Punct(p) if *p == punct && depth == 0 => return Some(i),
                Tok::Punct("(" | "[") => depth += 1,
                Tok::Punct(")" | "]") => depth -= 1,
                Tok::Punct("{") if punct != "{" => depth += 1,
                Tok::Punct("}") if punct != "{" => depth -= 1,
                Tok::Punct(";") if depth == 0 => return None,
                _ => {}
            }
        }
        None
    }

    fn statement_end(&self, from: usize, to: usize) -> usize {
        let mut depth = 0i32;
        for (i, tok) in self.toks.iter().enumerate().take(to).skip(from) {
            match tok {
                Tok::Punct("{" | "[" | "(") => depth += 1,
                Tok::Punct("}" | "]" | ")") => {
                    if depth == 0 {
                        return i;
                    }
                    depth -= 1;
                }
                Tok::Punct(";") if depth == 0 => return i,
                _ => {}
            }
        }
        to
    }

    fn matching(&self, open: usize) -> usize {
        let mut depth = 0i32;
        for (i, tok) in self.toks.iter().enumerate().skip(open) {
            match tok {
                Tok::Punct("{" | "[" | "(") => depth += 1,
                Tok::Punct("}" | "]" | ")") => {
                    depth -= 1;
                    if depth == 0 {
                        return i;
                    }
                }
                _ => {}
            }
        }
        self.toks.len()
    }
}

struct Scope<'a> {
    module: &'a Module,
    /// Local consts of a function body, by expression range.
    locals: HashMap<String, (usize, usize)>,
    parent: Option<&'a Scope<'a>>,
}

impl Scope<'_> {
    fn lookup(&self, name: &str) -> Result<Value, String> {
        if let Some(&(from, to)) = self.locals.get(name) {
            return self.eval(from, to).map_err(|e| format!("{name}: {e}"));
        }
        if let Some(parent) = self.parent {
            return parent.lookup(name);
        }
        let &(from, to) = self.module.consts.get(name).ok_or_else(|| format!("`{name}` is not defined"))?;
        self.eval(from, to).map_err(|e| format!("{name}: {e}"))
    }

    fn call(&self, name: &str) -> Result<Value, String> {
        let function = self.module.functions.get(name).ok_or_else(|| format!("`{name}` is not a function here"))?;
        let (from, to) = function.body;
        let (locals, _) = self.module.scan(from, to);
        let scope = Scope { module: self.module, locals, parent: Some(self) };
        let ret = (from..to)
            .find(|&i| self.module.toks[i] == Tok::Ident("return".into()) && depth_between(&self.module.toks, from, i) == 0)
            .ok_or_else(|| format!("`{name}` has no top-level return"))?;
        let end = self.module.statement_end(ret + 1, to);
        scope.eval(ret + 1, end).map_err(|e| format!("{name}(): {e}"))
    }

    fn eval(&self, from: usize, to: usize) -> Result<Value, String> {
        let mut p = Parser { scope: self, toks: &self.module.toks[..to], i: from };
        let value = p.expr()?;
        p.suffixes();
        if p.i < to {
            return Err(format!("unexpected {:?}", self.module.toks[p.i]));
        }
        Ok(value)
    }
}

fn depth_between(toks: &[Tok], from: usize, to: usize) -> i32 {
    toks[from..to].iter().fold(0, |d, t| match t {
        Tok::Punct("{" | "[" | "(") => d + 1,
        Tok::Punct("}" | "]" | ")") => d - 1,
        _ => d,
    })
}

struct Parser<'a, 's> {
    scope: &'a Scope<'s>,
    toks: &'a [Tok],
    i: usize,
}

impl Parser<'_, '_> {
    fn peek(&self) -> Option<&Tok> {
        self.toks.get(self.i)
    }
    fn eat(&mut self, punct: &str) -> bool {
        if matches!(self.peek(), Some(Tok::Punct(p)) if *p == punct) {
            self.i += 1;
            true
        } else {
            false
        }
    }
    fn expect(&mut self, punct: &str) -> Result<(), String> {
        if self.eat(punct) { Ok(()) } else { Err(format!("expected `{punct}`, found {:?}", self.peek())) }
    }

    /// `as const`, `as Type`, `satisfies Type`: types only, so skip to the end.
    fn suffixes(&mut self) {
        if matches!(self.peek(), Some(Tok::Ident(w)) if w == "as" || w == "satisfies") {
            self.i = self.toks.len();
        }
    }

    fn expr(&mut self) -> Result<Value, String> {
        let mut value = self.primary()?;
        loop {
            if self.eat(".") {
                let Some(Tok::Ident(key)) = self.peek().cloned() else { return Err("expected a property name".into()) };
                self.i += 1;
                value = value.get(&key).cloned().ok_or_else(|| format!("no property `{key}`"))?;
            } else if matches!(self.peek(), Some(Tok::Punct("["))) {
                self.i += 1;
                let index = self.expr()?;
                self.expect("]")?;
                let key = match index {
                    Value::Num(n) => n.to_string(),
                    Value::Str(s) => s,
                    _ => return Err("unsupported index".into()),
                };
                value = value.get(&key).cloned().ok_or_else(|| format!("no element `{key}`"))?;
            } else {
                return Ok(value);
            }
        }
    }

    fn primary(&mut self) -> Result<Value, String> {
        match self.peek().cloned() {
            Some(Tok::Num(n)) => {
                self.i += 1;
                Ok(Value::Num(n))
            }
            Some(Tok::Str(s)) => {
                self.i += 1;
                Ok(Value::Str(s))
            }
            Some(Tok::Punct("[")) => {
                self.i += 1;
                let mut items = Vec::new();
                while !self.eat("]") {
                    if self.eat("...") {
                        match self.expr()? {
                            Value::Arr(spread) => items.extend(spread),
                            _ => return Err("spread of a non-array".into()),
                        }
                    } else {
                        items.push(self.expr()?);
                    }
                    if !self.eat(",") {
                        self.expect("]")?;
                        break;
                    }
                }
                Ok(Value::Arr(items))
            }
            Some(Tok::Punct("{")) => {
                self.i += 1;
                let mut fields: Vec<(String, Value)> = Vec::new();
                while !self.eat("}") {
                    if self.eat("...") {
                        match self.expr()? {
                            Value::Obj(spread) => fields.extend(spread),
                            _ => return Err("spread of a non-object".into()),
                        }
                    } else {
                        let key = match self.peek().cloned() {
                            Some(Tok::Ident(k)) | Some(Tok::Str(k)) => k,
                            Some(Tok::Num(n)) => n.to_string(),
                            other => return Err(format!("unexpected object key {other:?}")),
                        };
                        self.i += 1;
                        let value = if self.eat(":") { self.expr()? } else { self.scope.lookup(&key)? };
                        fields.retain(|(k, _)| *k != key);
                        fields.push((key, value));
                    }
                    if !self.eat(",") {
                        self.expect("}")?;
                        break;
                    }
                }
                Ok(Value::Obj(fields))
            }
            Some(Tok::Ident(name)) => {
                self.i += 1;
                match name.as_str() {
                    "true" => return Ok(Value::Bool(true)),
                    "false" => return Ok(Value::Bool(false)),
                    "null" | "undefined" => return Ok(Value::Null),
                    _ => {}
                }
                if self.eat("(") {
                    let mut args = Vec::new();
                    while !self.eat(")") {
                        args.push(self.expr()?);
                        if !self.eat(",") {
                            self.expect(")")?;
                            break;
                        }
                    }
                    if args.is_empty() && self.scope.module.functions.contains_key(&name) {
                        return self.scope.call(&name);
                    }
                    return Ok(Value::Call(name, args));
                }
                self.scope.lookup(&name)
            }
            other => Err(format!("unsupported expression at {other:?}")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_function_scoped_consts_spreads_and_member_access() {
        let src = r#"
            import type { X } from "@/types";
            export const term = { id: "even-2027", startsOn: "2026-12-21" } as const;
            export interface Shape { a: string; }
            function one(): Pages {
              const a: Row[] = [[1, "09:00", "lab"]];
              const pick: Choice = { id: "p", options: [{ section: "B1", classes: [[2, "10:00", "x"]] }] };
              const s: Sched = { classes: [...a, ...pick.options[0].classes], choices: [pick] };
              return { cs: { 1: s } };
            }
            function two(): Pages {
              const a: Row[] = [[5, "11:00", "y"]]; // same name, other scope
              return { ec: { 2: { classes: a, choices: [] } } };
            }
            export const pages = { 4: one(), 6: two() };
            export const menu = [ make(0, { breakfast: ["Idli", 'Vada'] }) ];
            export const later = (now: Date): { x: number } => { return { x: 1 }; };
        "#;
        let m = Module::parse(src).unwrap();
        assert_eq!(m.value("term").unwrap().get("id").and_then(Value::str), Some("even-2027"));
        let pages = m.value("pages").unwrap();
        let classes = pages.get("4").unwrap().get("cs").unwrap().get("1").unwrap().get("classes").unwrap();
        assert_eq!(classes.arr().unwrap().len(), 2);
        assert_eq!(classes.get("1").unwrap().get("0").and_then(Value::num), Some(2.0));
        let ec = pages.get("6").unwrap().get("ec").unwrap().get("2").unwrap().get("classes").unwrap();
        assert_eq!(ec.get("0").unwrap().get("1").and_then(Value::str), Some("11:00"));
        let menu = m.value("menu").unwrap();
        let Value::Call(name, args) = &menu.arr().unwrap()[0] else { panic!() };
        assert_eq!((name.as_str(), args.len()), ("make", 2));
    }

    #[test]
    fn refuses_what_it_cannot_read_instead_of_guessing() {
        let m = Module::parse("export const a = b + 1; const t = `x${a}`; export const ok = [1];").unwrap();
        assert!(m.value("a").is_err());
        assert!(m.value("t").is_err());
        assert!(m.value("missing").is_err());
        assert_eq!(m.value("ok").unwrap(), Value::Arr(vec![Value::Num(1.0)]));
    }
}
