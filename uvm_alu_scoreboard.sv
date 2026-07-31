// ============================================================
// UVM TB — 4-bit ALU — first full UVM environment
// Portfolio project: "UVM TB — 4-bit ALU" (Beginner)
// ============================================================
// Design decision: the reference model was written independently
// from the RTL rather than derived from the DUT source — a
// copied reference model just replicates the design's own bugs.
// ============================================================

import uvm_pkg::*;
`include "uvm_macros.svh"

class alu_txn extends uvm_sequence_item;
    rand logic [3:0] a, b;
    rand logic [2:0] op;
    logic [3:0]      result;
    logic            carry;

    `uvm_object_utils_begin(alu_txn)
        `uvm_field_int(a, UVM_ALL_ON)
        `uvm_field_int(b, UVM_ALL_ON)
        `uvm_field_int(op, UVM_ALL_ON)
        `uvm_field_int(result, UVM_ALL_ON)
        `uvm_field_int(carry, UVM_ALL_ON)
    `uvm_object_utils_end

    function new(string name = "alu_txn");
        super.new(name);
    endfunction
endclass


class alu_scoreboard extends uvm_scoreboard;
    `uvm_component_utils(alu_scoreboard)

    uvm_analysis_imp #(alu_txn, alu_scoreboard) analysis_export;

    function new(string name, uvm_component parent);
        super.new(name, parent);
        analysis_export = new("analysis_export", this);
    endfunction

    function void write(alu_txn txn);
        logic [4:0] exp;
        case (txn.op)
            3'b000: exp = txn.a + txn.b;
            3'b001: exp = txn.a - txn.b;
            3'b010: exp = {1'b0, txn.a & txn.b};
            3'b011: exp = {1'b0, txn.a | txn.b};
            3'b100: exp = {1'b0, txn.a ^ txn.b};
            default: exp = 0;
        endcase
        if (txn.result !== exp[3:0] || txn.carry !== exp[4])
            `uvm_error("SB", $sformatf(
                "op=%0b a=%0h b=%0h got=%0h exp=%0h",
                txn.op, txn.a, txn.b, txn.result, exp[3:0]))
        else
            `uvm_info("SB", $sformatf("PASS op=%0b a=%0h b=%0h", txn.op, txn.a, txn.b), UVM_HIGH)
    endfunction
endclass
