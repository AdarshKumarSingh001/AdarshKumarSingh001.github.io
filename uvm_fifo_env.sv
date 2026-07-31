// ============================================================
// UVM Env — Synchronous FIFO — dual-agent environment
// Portfolio project: "UVM Env — Synchronous FIFO" (Medium)
// ============================================================
// Design decision: the scoreboard is split into two analysis
// imports — push and pop — sharing one reference queue. Push
// transactions enqueue; pop transactions dequeue and compare,
// with zero timing logic needed.
// ============================================================

import uvm_pkg::*;
`include "uvm_macros.svh"

typedef struct packed {
    logic [7:0] data;
    logic       valid;
} fifo_pkt_t;

class fifo_txn extends uvm_sequence_item;
    rand fifo_pkt_t wdata;
    fifo_pkt_t      rdata;
    logic           full_flag, empty_flag;

    `uvm_object_utils(fifo_txn)
    function new(string name = "fifo_txn");
        super.new(name);
    endfunction
endclass


class fifo_scoreboard extends uvm_scoreboard;
    `uvm_component_utils(fifo_scoreboard)

    uvm_analysis_imp_push #(fifo_txn, fifo_scoreboard) push_imp;
    uvm_analysis_imp_pop  #(fifo_txn, fifo_scoreboard) pop_imp;
    fifo_pkt_t ref_q[$];

    function new(string name, uvm_component parent);
        super.new(name, parent);
        push_imp = new("push_imp", this);
        pop_imp  = new("pop_imp", this);
    endfunction

    function void write_push(fifo_txn txn);
        if (!txn.full_flag) ref_q.push_back(txn.wdata);
    endfunction

    function void write_pop(fifo_txn txn);
        fifo_pkt_t exp;
        if (!txn.empty_flag) begin
            exp = ref_q.pop_front();
            if (txn.rdata !== exp)
                `uvm_error("SB", $sformatf(
                    "FIFO mismatch: got=%p exp=%p", txn.rdata, exp))
        end
    endfunction
endclass
