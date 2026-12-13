import { Component } from "../../../../src/Badger";

class Component2 extends Component {
  message() {
    this.debug("message()");
    return this.props.message;
  }
}

export default Component2