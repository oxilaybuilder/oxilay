use serde_json::Value;
use std::cell::RefCell;

type Result<T> = std::result::Result<T, String>;

fn path(nodes: &[Value], id: &str) -> Option<Vec<usize>> {
    for (i, node) in nodes.iter().enumerate() {
        if node["id"].as_str() == Some(id) {
            return Some(vec![i]);
        }
        if let Some(mut child) = node["children"]
            .as_array()
            .and_then(|items| path(items, id))
        {
            child.insert(0, i);
            return Some(child);
        }
    }
    None
}

fn children<'a>(mut list: &'a mut Vec<Value>, indices: &[usize]) -> Result<&'a mut Vec<Value>> {
    for i in indices {
        list = list
            .get_mut(*i)
            .and_then(|node| node["children"].as_array_mut())
            .ok_or("Invalid container")?;
    }
    Ok(list)
}

fn apply(nodes: &mut Vec<Value>, cmd: &Value) -> Result<()> {
    let op = cmd["op"].as_str().ok_or("Missing operation")?;
    let id = cmd["id"].as_str().unwrap_or("");
    let origin = path(nodes, id);
    if op == "set" || op == "remove" {
        let (i, parent) = origin
            .as_deref()
            .and_then(|p| p.split_last())
            .ok_or("Element missing")?;
        let list = children(nodes, parent)?;
        if op == "remove" {
            list.remove(*i);
        } else {
            let key = cmd["key"].as_str().ok_or("Missing key")?;
            if !matches!(key, "props" | "style" | "className" | "cssId" | "name") {
                return Err("Unknown field".into());
            }
            list[*i][key] = cmd["value"].clone();
        }
        return Ok(());
    }
    if op != "add" && op != "move" {
        return Err("Unknown operation".into());
    }
    let parent = cmd["parent"].as_str();
    let dest = match parent {
        Some(id) => path(nodes, id).ok_or("Container missing")?,
        None => vec![],
    };
    if op == "move" && dest.starts_with(origin.as_deref().ok_or("Element missing")?) {
        return Err("Cannot move into a descendant".into());
    }
    let before = cmd["before"].as_str();
    let list = children(nodes, &dest)?;
    let mut index = match before {
        Some(anchor) => list
            .iter()
            .position(|n| n["id"] == anchor)
            .ok_or("Invalid drop position")?,
        None => list.len(),
    };
    let node = if op == "add" {
        let block = &cmd["block"];
        let new_id = block["id"].as_str().ok_or("Missing ID")?;
        if path(nodes, new_id).is_some() {
            return Err("Duplicate ID".into());
        }
        block.clone()
    } else {
        let (i, old_parent) = origin.as_ref().unwrap().split_last().unwrap();
        if old_parent == dest && *i < index {
            index -= 1;
        }
        children(nodes, old_parent)?.remove(*i)
    };
    // Removing a preceding sibling can change the container's path.
    let dest = parent.and_then(|id| path(nodes, id)).unwrap_or_default();
    children(nodes, &dest)?.insert(index, node);
    Ok(())
}

#[derive(Default)]
struct Editor {
    settings: Value,
    nodes: Vec<Value>,
    input: Vec<u8>,
    output: Vec<u8>,
}
thread_local! { static EDITOR: RefCell<Editor> = RefCell::new(Editor::default()); }

#[no_mangle]
pub extern "C" fn input(length: usize) -> *mut u8 {
    EDITOR.with(|state| {
        let mut e = state.borrow_mut();
        e.input.resize(length, 0);
        e.input.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn execute(action: u32) -> usize {
    EDITOR.with(|state| {
        let mut e = state.borrow_mut();
        let result: Result<Vec<u8>> = (|| {
            if action == 4 {
                return serde_json::to_vec(&e.settings).map_err(|err| err.to_string());
            }
            if action == 2 {
                return serde_json::to_vec(&e.nodes).map_err(|err| err.to_string());
            }
            let value = serde_json::from_slice(&e.input).map_err(|err| err.to_string())?;
            if action == 0 {
                if let Value::Array(nodes) = value {
                    e.nodes = nodes;
                } else {
                    return Err("Expected blocks".into());
                }
            } else if action == 3 {
                e.settings = value;
            } else if value["op"] == "page" {
                let key = value["key"].as_str().ok_or("Missing page setting")?;
                let setting = e.settings.get_mut(key).ok_or("Unknown page setting")?;
                *setting = value["value"].clone();
            } else {
                apply(&mut e.nodes, &value)?;
            }
            Ok(Vec::new())
        })();
        e.output = result.unwrap_or_else(|error| error.into_bytes());
        e.output.len()
    })
}

#[no_mangle]
pub extern "C" fn output() -> *const u8 {
    EDITOR.with(|state| state.borrow().output.as_ptr())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn move_across_shifted_parent_and_reject_cycles() {
        let mut nodes = vec![
            json!({"id":"a"}),
            json!({"id":"b","children":[{"id":"c","children":[]}]}),
        ];
        apply(&mut nodes, &json!({"op":"move","id":"a","parent":"c"})).unwrap();
        assert_eq!(nodes[0]["children"][0]["children"][0]["id"], "a");
        let saved = nodes.clone();
        assert!(apply(&mut nodes, &json!({"op":"move","id":"b","parent":"c"})).is_err());
        assert_eq!(saved, nodes);
    }
}
