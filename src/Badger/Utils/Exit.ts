import process from 'node:process'

export function exit(value: number, message?: string): never {
  if (message) {
    console.log(message);
  }
  process.exit(value);
}

export function quit(message?: string): never {
  exit(0, message);
}

export function abort(message?: string): never {
  exit(1, message);
}
